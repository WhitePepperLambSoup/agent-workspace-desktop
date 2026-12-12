"""Save an answer as a file of the open folder (exports/): Word or Markdown. The window prints
PDFs itself, from the answer as it shows it."""

from __future__ import annotations

import os
import re
import sqlite3
import tempfile
from datetime import datetime
from pathlib import Path

from agent_workspace.storage import SQLiteEventStore
from agent_workspace.tools.office_formats import markdown_docx
from agent_workspace.tools.paths import WorkspacePaths
from agent_workspace.ui_gateway.gateway_common import GatewayError, GatewayReply
from agent_workspace.ui_gateway.gateway_state import GatewayState
from agent_workspace.ui_gateway.protocol import CommandEnvelope

EXPORT_COMMANDS = frozenset({"answer.export"})
EXPORT_FOLDER = "exports"
_MAX_MARKDOWN = 2 * 1024 * 1024


def export_name(title: str, suffix: str, now: datetime | None = None) -> str:
    """A file name from the answer's title (letters of any script, digits, dashes) and the time."""
    words = re.sub(r"[^\w]+", "-", title.strip(), flags=re.UNICODE).strip("-_")[:40] or "answer"
    stamp = (now or datetime.now()).strftime("%Y%m%d-%H%M%S")
    return f"{words}-{stamp}{suffix}"


class ExportCommands(GatewayState):
    def _export_command(self, command: CommandEnvelope) -> GatewayReply:
        if command.session_id is not None:
            raise GatewayError("invalid_session")
        self._require_payload(command, {"format"}, optional={"title", "markdown", "eventId"})
        payload = command.payload
        kind, title = payload["format"], payload.get("title", "")
        with self._lock:
            workspace = self._workspace
            session_id = self._selected_session_id
        markdown = payload.get("markdown")
        event_id = payload.get("eventId")
        if markdown is None and isinstance(event_id, str) and session_id is not None:
            # A reply too long to send in one message (about 350,000 Chinese characters fill
            # its 1 MiB): the window names it, and its text is read from the conversation.
            try:
                markdown = SQLiteEventStore.get_reply_text_read_only(
                    self._database, session_id, event_id
                )
            except (OSError, ValueError, sqlite3.DatabaseError):
                raise GatewayError("storage_unavailable") from None
        elif event_id is not None:
            raise GatewayError("invalid_payload")
        if (
            kind not in {"docx", "md"}
            or not isinstance(markdown, str)
            or not isinstance(title, str)
        ):
            raise GatewayError("invalid_payload")
        if not markdown.strip() or len(markdown) > _MAX_MARKDOWN or len(title) > 300:
            raise GatewayError("invalid_payload")
        if workspace is None:
            raise GatewayError("runtime_unconfigured")
        paths = WorkspacePaths(workspace)
        folder = paths.resolve(EXPORT_FOLDER)
        try:
            folder.mkdir(parents=True, exist_ok=True)
            target = unused(folder / export_name(title or markdown.splitlines()[0], f".{kind}"))
            data = markdown_docx(markdown, title) if kind == "docx" else markdown.encode("utf-8")
            write_new(target, data)
        except OSError:
            raise GatewayError("storage_unavailable") from None
        return self._reply(
            "answer.export.result",
            {"path": paths.relative(target), "bytes": len(data)},
            session_id=None,
        )


def unused(target: Path) -> Path:
    """target, or target-2, -3 … when a file of that name is there (two saves in one second)."""
    candidate, number = target, 2
    while candidate.exists():
        candidate = target.with_name(f"{target.stem}-{number}{target.suffix}")
        number += 1
    return candidate


def write_new(target: Path, data: bytes) -> None:
    descriptor, temporary = tempfile.mkstemp(prefix=".export-", dir=target.parent)
    try:
        with os.fdopen(descriptor, "wb") as stream:
            stream.write(data)
        os.replace(temporary, target)
    except BaseException:
        Path(temporary).unlink(missing_ok=True)
        raise
