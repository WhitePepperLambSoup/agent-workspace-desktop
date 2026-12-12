from __future__ import annotations

import asyncio
import contextlib
import os
import re
import threading
import tomllib
from collections.abc import Awaitable, Callable, Coroutine, Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from agent_workspace.credentials import CredentialStore, mcp_credential_target
from agent_workspace.tools.base import ToolError
from agent_workspace.tools.mcp_allowlist import (
    CompositeMcpAllowlist,
    McpAllowlist,
    McpAllowlistError,
)
from agent_workspace.tools.mcp_client import (
    McpProxyTool,
    McpToolDefinition,
    StdioMcpClient,
    sanitize_environment,
)
from agent_workspace.tools.paths import StrPath

_CONNECT_TIMEOUT_SECONDS = 20.0
_CONNECT_CLEANUP_SECONDS = 5.0
_ENVIRONMENT_NAME = re.compile(r"[A-Za-z_][A-Za-z0-9_]{0,127}\Z")
_MAX_ENVIRONMENT_VALUE_CHARS = 32 * 1024


class McpHostError(ValueError):
    pass


@dataclass(frozen=True, slots=True)
class McpServerConfig:
    id: str
    command: tuple[str, ...]
    allowlist: McpAllowlist | CompositeMcpAllowlist = field(default_factory=McpAllowlist)
    # `yolo = true` under the server: YOLO mode runs its tools without asking (off by default).
    yolo: bool = False
    # `env`: variables set for the server as written, sorted by name.
    env: tuple[tuple[str, str], ...] = ()
    # `credentials`: variable name -> id of a secret in the app's credential store, read when the
    # server starts. The approval covers the names and ids, never the secrets.
    credentials: tuple[tuple[str, str], ...] = ()


def load_mcp_servers(workspace: StrPath) -> tuple[McpServerConfig, ...]:
    """Load MCP stdio server declarations from .agent/mcp.toml."""
    root = Path(workspace)
    try:
        root = root.resolve(strict=True)
    except (OSError, RuntimeError):
        return ()
    path = root / ".agent" / "mcp.toml"
    if not path.is_file():
        return ()
    try:
        with path.open("rb") as stream:
            raw: object = tomllib.load(stream)
    except (OSError, tomllib.TOMLDecodeError, UnicodeDecodeError) as exc:
        raise McpHostError(f"cannot read MCP config {path}: {exc}") from None
    if not isinstance(raw, dict) or not isinstance(raw.get("servers"), list):
        raise McpHostError(f"MCP config {path} must declare a [[servers]] list")
    try:
        global_allowlist = _allowlist_from_raw(raw.get("allowlist"))
    except McpAllowlistError as exc:
        raise McpHostError(f"MCP config {path} allowlist is invalid: {exc}") from None
    servers: list[McpServerConfig] = []
    for entry in raw["servers"]:
        if not isinstance(entry, dict):
            raise McpHostError(f"MCP config {path} contains an invalid server entry")
        server_id = entry.get("id")
        command = entry.get("command")
        yolo = entry.get("yolo", False)
        if (
            type(yolo) is not bool
            or not isinstance(server_id, str)
            or not server_id
            or len(server_id) > 64
            or any(
                character not in "abcdefghijklmnopqrstuvwxyz0123456789._-"
                for character in server_id
            )
            or not isinstance(command, list)
            or len(command) < 1
            or any(not isinstance(item, str) or not item for item in command)
        ):
            raise McpHostError(f"MCP config {path} contains an invalid server entry")
        if any(server.id == server_id for server in servers):
            raise McpHostError(f"MCP server id {server_id!r} is duplicated")
        try:
            server_allowlist = _allowlist_from_raw(entry.get("allowlist"))
        except McpAllowlistError as exc:
            raise McpHostError(f"MCP config {path} allowlist is invalid: {exc}") from None
        if global_allowlist.allow or global_allowlist.deny:
            effective_allowlist: McpAllowlist | CompositeMcpAllowlist = CompositeMcpAllowlist(
                global_allowlist, server_allowlist
            )
        else:
            effective_allowlist = server_allowlist
        env, credentials = _server_variables(entry, server_id, path)
        servers.append(
            McpServerConfig(
                server_id,
                tuple(command),
                effective_allowlist,
                yolo,
                env,
                credentials,
            )
        )
    return tuple(servers)


def _server_variables(
    entry: dict[str, Any], server_id: str, path: Path
) -> tuple[tuple[tuple[str, str], ...], tuple[tuple[str, str], ...]]:
    """A server's `env` and `credentials` tables, checked and sorted by name."""
    tables: list[tuple[tuple[str, str], ...]] = []
    seen: set[str] = set()
    for key in ("env", "credentials"):
        raw = entry.get(key, {})
        if not isinstance(raw, dict):
            raise McpHostError(f"MCP config {path}, server {server_id!r}: {key} must be a table")
        items: list[tuple[str, str]] = []
        for name, value in raw.items():
            if not isinstance(name, str) or _ENVIRONMENT_NAME.fullmatch(name) is None:
                raise McpHostError(
                    f"MCP config {path}, server {server_id!r}: {name!r} is not a variable name"
                )
            # Windows reads variable names without regard to case.
            if name.upper() in seen:
                raise McpHostError(f"MCP config {path}, server {server_id!r}: {name} is set twice")
            seen.add(name.upper())
            if not isinstance(value, str) or "\x00" in value:
                raise McpHostError(
                    f"MCP config {path}, server {server_id!r}: {key}.{name} must be a string"
                )
            if key == "env" and len(value) > _MAX_ENVIRONMENT_VALUE_CHARS:
                raise McpHostError(
                    f"MCP config {path}, server {server_id!r}: env.{name} is too long"
                )
            if key == "credentials":
                try:
                    mcp_credential_target(value)
                except ValueError as exc:
                    raise McpHostError(
                        f"MCP config {path}, server {server_id!r}: credentials.{name}: {exc}"
                    ) from None
            items.append((name, value))
        tables.append(tuple(sorted(items)))
    return tables[0], tables[1]


def _allowlist_from_raw(raw: object) -> McpAllowlist:
    if raw is None:
        return McpAllowlist()
    if not isinstance(raw, dict):
        raise McpAllowlistError("MCP allowlist must be a table")
    allow = raw.get("allow", ())
    deny = raw.get("deny", ())
    if not isinstance(allow, (list, tuple)) or not all(isinstance(item, str) for item in allow):
        raise McpAllowlistError("MCP allowlist 'allow' must be a string array")
    if not isinstance(deny, (list, tuple)) or not all(isinstance(item, str) for item in deny):
        raise McpAllowlistError("MCP allowlist 'deny' must be a string array")
    return McpAllowlist(tuple(allow), tuple(deny))


class McpHost:
    """Hosts MCP stdio clients on a dedicated event loop thread.

    The application runtime is constructed synchronously, so connecting is a
    blocking bootstrap step with a bounded timeout; tool calls submitted from
    the main event loop are bridged onto the host loop afterwards.
    """

    def __init__(
        self,
        servers: tuple[McpServerConfig, ...],
        *,
        cwd: StrPath | None = None,
        credentials: Callable[[], CredentialStore] | None = None,
    ) -> None:
        self._servers = servers
        # Servers start in the workspace, as their approval says, so a declared
        # ["python", "server.py"] finds a script kept in the workspace.
        self._cwd = None if cwd is None else str(cwd)
        # Given (the desktop and the command line), each server also gets its `env` and the
        # credentials it names, from the store this opens when a server names one. Without it
        # (the phone, whose approval does not show them) servers get the filtered environment
        # only, as before.
        self._credentials = credentials
        self._clients: list[StdioMcpClient] = []
        self._proxies: tuple[McpProxyTool, ...] = ()
        self._startup_failures: dict[str, str] = {}
        self._loop = asyncio.new_event_loop()
        self._thread = threading.Thread(
            target=self._run_loop,
            name="agent-workspace-mcp",
            daemon=True,
        )
        self._connected = False
        self._closed = False

    def _run_loop(self) -> None:
        """Run the host loop and close it when run_forever exits."""
        asyncio.set_event_loop(self._loop)
        try:
            self._loop.run_forever()
        finally:
            with contextlib.suppress(BaseException):
                self._loop.close()

    def connect_sync(
        self,
        *,
        timeout: float = _CONNECT_TIMEOUT_SECONDS,
    ) -> tuple[McpProxyTool, ...]:
        """Start every server at the same time, each with ``timeout`` for it; see
        ``startup_failures`` for the ones left out because they did not make it."""
        if self._connected or self._closed:
            return self._proxies
        self._thread.start()
        future = asyncio.run_coroutine_threadsafe(self._connect(timeout), self._loop)
        try:
            self._proxies = tuple(future.result(timeout=timeout + _CONNECT_CLEANUP_SECONDS))
        except BaseException:
            future.cancel()
            self.close_sync()
            raise
        self._connected = True
        return self._proxies

    def tools(self) -> tuple[McpProxyTool, ...]:
        return self._proxies

    def startup_failures(self) -> dict[str, str]:
        """Why each server left out at startup could not start, by server id."""
        return dict(self._startup_failures)

    def health_sync(self, *, timeout: float = 2.0) -> tuple[dict[str, Any], ...]:
        """Ping each connected MCP server on the host loop."""
        if not self._connected or self._closed:
            return ()
        futures = [
            (
                client,
                asyncio.run_coroutine_threadsafe(client.ping(), self._loop),
            )
            for client in self._clients
        ]
        reports: list[dict[str, Any]] = []
        for client, future in futures:
            try:
                future.result(timeout=timeout)
                reports.append({"command": list(client.command), "healthy": True})
            except BaseException:
                reports.append({"command": list(client.command), "healthy": False})
        return tuple(reports)

    def ensure_healthy_sync(
        self,
        *,
        timeout: float = _CONNECT_TIMEOUT_SECONDS,
        max_attempts: int = 3,
        backoff_seconds: float = 0.5,
    ) -> tuple[dict[str, Any], ...]:
        """Ping servers and reconnect failed children before returning reports."""
        reports = self.health_sync(timeout=min(timeout, 2.0))
        if not any(not bool(report.get("healthy")) for report in reports):
            return reports
        unhealthy_ids = {
            server.id
            for server, report in zip(self._servers, reports, strict=False)
            if not bool(report.get("healthy"))
        }
        reconnect = self.reconnect_sync(
            timeout=timeout,
            max_attempts=max_attempts,
            backoff_seconds=backoff_seconds,
            server_ids=unhealthy_ids,
        )
        by_server = {str(report.get("server_id")): report for report in reconnect}
        health_by_server = {
            server.id: report for server, report in zip(self._servers, reports, strict=False)
        }
        return tuple(
            {
                "command": list(client.command),
                "healthy": (
                    bool(by_server[server.id].get("connected", False))
                    if server.id in by_server
                    else bool(health_by_server.get(server.id, {}).get("healthy", False))
                ),
            }
            for server, client in zip(self._servers, self._clients, strict=False)
        )

    def status_sync(self, *, timeout: float = 2.0) -> tuple[dict[str, Any], ...]:
        """Return connection state for every configured MCP server."""
        del timeout  # Kept for parity with ``health_sync`` and future probes.
        if self._closed:
            return ()
        return tuple(
            {
                "server_id": server.id,
                "command": list(client.command),
                **client.status(),
            }
            for server, client in zip(self._servers, self._clients, strict=False)
        )

    def reconnect_sync(
        self,
        *,
        timeout: float = _CONNECT_TIMEOUT_SECONDS,
        max_attempts: int = 3,
        backoff_seconds: float = 0.5,
        server_ids: set[str] | None = None,
    ) -> tuple[dict[str, Any], ...]:
        """Reconnect unhealthy MCP servers and return bounded lifecycle reports."""
        if self._closed or not self._connected:
            return ()
        selected = tuple(
            (server, client)
            for server, client in zip(self._servers, self._clients, strict=False)
            if server_ids is None or server.id in server_ids
        )
        futures = [
            (
                server,
                client,
                asyncio.run_coroutine_threadsafe(
                    client.reconnect(
                        max_attempts=max_attempts,
                        backoff_seconds=backoff_seconds,
                    ),
                    self._loop,
                ),
            )
            for server, client in selected
        ]
        reports: list[dict[str, Any]] = []
        for server, client, future in futures:
            try:
                report = future.result(timeout=timeout)
            except BaseException as exc:
                reports.append(
                    {
                        "server_id": server.id,
                        "command": list(client.command),
                        "connected": False,
                        "error": " ".join(str(exc).split())[:1000] or type(exc).__name__,
                    }
                )
            else:
                reports.append(
                    {
                        "server_id": server.id,
                        "command": list(client.command),
                        **report,
                    }
                )
        return tuple(reports)

    async def _start_server(
        self, client: StdioMcpClient, timeout: float, refused: str | None = None
    ) -> tuple[McpToolDefinition, ...]:
        if refused is not None:
            raise McpHostError(refused)
        try:
            async with asyncio.timeout(timeout):
                await client.connect()
                return await client.list_tools()
        except BaseException:
            await client.aclose()
            raise

    def _server_environment(self, server: McpServerConfig) -> dict[str, str] | None:
        """The environment a server starts with: the filtered one of this process, the server's
        `env` and its credentials, read now. None leaves the client's default."""
        if self._credentials is None:
            return None
        overrides = dict(server.env)
        for name, credential_id in server.credentials:
            try:
                secret = self._credentials().get(mcp_credential_target(credential_id))
            except (OSError, ValueError) as exc:
                raise McpHostError(
                    f"credential {credential_id!r} for {name} could not be read: {exc}"
                ) from None
            if not secret:
                raise McpHostError(
                    f"credential {credential_id!r} for {name} is not stored; store it on the "
                    "desktop app's Agent setup page, or with `agent-workspace credentials mcp-set "
                    f"{credential_id} --secret-env <VARIABLE>`"
                )
            overrides[name] = secret
        environment = sanitize_environment()
        if os.name == "nt":
            # One variable per name whatever its case, or which one the server sees is not known.
            upper = {name.upper() for name in overrides}
            environment = {k: v for k, v in environment.items() if k.upper() not in upper}
        environment.update(overrides)
        return environment

    async def _connect(self, timeout: float) -> list[McpProxyTool]:
        environments: list[dict[str, str] | None] = []
        refusals: dict[str, str] = {}
        for server in self._servers:
            try:
                environments.append(self._server_environment(server))
            except McpHostError as exc:
                # A missing credential keeps this server from starting, not the others.
                refusals[server.id] = str(exc)
                environments.append(None)
        # One client for each server from here on: closing the host reaches those still
        # starting, and the lifecycle methods go through both lists side by side.
        self._clients.extend(
            StdioMcpClient(
                server.command,
                cwd=self._cwd,
                environment=environment,
                init_timeout_seconds=timeout,
            )
            for server, environment in zip(self._servers, environments, strict=True)
        )
        started = await asyncio.gather(
            *(
                self._start_server(client, timeout, refusals.get(server.id))
                for server, client in zip(self._servers, self._clients, strict=True)
            ),
            return_exceptions=True,
        )
        proxies: list[McpProxyTool] = []
        registered_names: set[str] = set()
        for server, client, result in zip(self._servers, self._clients, started, strict=True):
            if isinstance(result, BaseException):
                self._startup_failures[server.id] = (
                    f"did not start within {timeout:g} seconds"
                    if isinstance(result, TimeoutError)
                    else " ".join(str(result).split())[:1000] or type(result).__name__
                )
                continue
            definitions = tuple(
                definition for definition in result if server.allowlist.allows(definition.name)
            )
            for definition in definitions:
                base_name = "mcp_" + re.sub(r"[^a-zA-Z0-9_-]", "_", definition.name)
                if base_name in registered_names:
                    tool_name = f"mcp_{server.id}_{re.sub(r'[^a-zA-Z0-9_-]', '_', definition.name)}"
                else:
                    tool_name = base_name
                if tool_name in registered_names:
                    idx = 2
                    while f"{tool_name}_{idx}" in registered_names:
                        idx += 1
                    tool_name = f"{tool_name}_{idx}"
                registered_names.add(tool_name)
                proxies.append(
                    McpProxyTool(
                        client,
                        definition,
                        submit=self.submit,
                        server_id=server.id,
                        tool_name=tool_name,
                        yolo_opt_in=server.yolo,
                    )
                )
        return proxies

    def submit(self, operation: Coroutine[Any, Any, str]) -> Awaitable[str]:
        try:
            running = asyncio.get_running_loop()
        except RuntimeError:
            running = None
        if running is self._loop:
            return operation
        return asyncio.wrap_future(asyncio.run_coroutine_threadsafe(operation, self._loop))

    async def aclose(self) -> None:
        clients = tuple(self._clients)
        self._clients.clear()
        await asyncio.gather(*(client.aclose() for client in clients), return_exceptions=True)

    def close_sync(self) -> None:
        if self._closed:
            return
        self._closed = True
        if self._loop.is_running():

            async def _shutdown() -> None:
                await self.aclose()

            future = asyncio.run_coroutine_threadsafe(_shutdown(), self._loop)
            with contextlib.suppress(BaseException):
                future.result(timeout=5.0)
            self._loop.call_soon_threadsafe(self._loop.stop)
        else:
            self._loop.close()
        self._thread.join(timeout=5.0)


def build_mcp_host(
    workspace: StrPath,
    servers: Sequence[McpServerConfig] | None = None,
    *,
    credentials: Callable[[], CredentialStore] | None = None,
) -> McpHost | None:
    if servers is None:
        servers = load_mcp_servers(workspace)
    if not servers:
        return None
    host = McpHost(tuple(servers), cwd=Path(workspace), credentials=credentials)
    try:
        host.connect_sync()
    except BaseException as exc:
        host.close_sync()
        raise ToolError(f"MCP server startup failed: {exc}") from None
    return host
