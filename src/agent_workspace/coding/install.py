"""Puts the npm packages of a language server in the app's tools folder, without npm.

The packages it fetches have no dependencies, so each one is its registry tarball unpacked
under ``<tools>/node_modules/<name>``. Each is an exact release whose SHA-512 is pinned below; the
tarball is checked against that hash, unpacked into a temporary folder, and only then put in place.
"""

from __future__ import annotations

import base64
import binascii
import hashlib
import io
import json
import shutil
import tarfile
import tempfile
from collections.abc import Callable, Mapping
from pathlib import Path, PurePosixPath

import httpx

from .servers import ServerSpec

# The mirror answers quickly in China; the main registry is the fallback.
REGISTRIES = ("https://registry.npmmirror.com", "https://registry.npmjs.org")
_MAX_TARBALL_BYTES = 64 * 1024 * 1024

# The releases installed from here (servers.py), each with the SHA-512 integrity published for it
# (registry.npmjs.org and registry.npmmirror.com agree). A tarball is checked against this, not
# against the metadata of the registry it came from: a tampered mirror would change both.
PINNED_INTEGRITY: dict[str, str] = {
    "pyright@1.1.414": (
        "sha512-FPZZb51jepDX4eP7TEYDeNFtmE3WgwkkEcJpvH3/QmUSsj0EAy3L"
        "Xu+xB4T/FWDejtsXlCfFr/rbWFjwuwuXww=="
    ),
    "typescript-language-server@5.3.0": (
        "sha512-5puofxZHgFdAYtfNpmwCAvgtaYgg8wrUnH30m7Ze3QuguId5RNRa"
        "dKASpOpyDxTyUdAF51FjhTdjntLw/EuWcQ=="
    ),
    "typescript@5.9.3": (
        "sha512-jl1vZzPDinLr9eUt3J/t7V6FgNEw9QjvBPdysz9KfQDD41fQrC2Y"
        "4vKQdiaUpFT4bXlb1RHhLpp8wtm6M5TgSw=="
    ),
}

type Fetch = Callable[[str, dict[str, str]], bytes]


class InstallError(RuntimeError):
    pass


def _fetch(url: str, headers: dict[str, str]) -> bytes:
    with httpx.Client(timeout=60.0, follow_redirects=True) as client:
        response = client.get(url, headers=headers)
        response.raise_for_status()
        if len(response.content) > _MAX_TARBALL_BYTES:
            raise InstallError(f"{url} is larger than expected")
        return response.content


def _verify(data: bytes, integrity: str) -> None:
    try:
        expected = base64.b64decode(integrity.removeprefix("sha512-"), validate=True)
    except (binascii.Error, ValueError):
        raise InstallError("the pinned integrity hash is malformed") from None
    if not integrity.startswith("sha512-") or len(expected) != hashlib.sha512().digest_size:
        raise InstallError("the pinned integrity hash is malformed")
    if hashlib.sha512(data).digest() != expected:
        raise InstallError("the download does not match the pinned integrity hash")


def _unpack(data: bytes, destination: Path) -> None:
    inside = destination.resolve()
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as archive:
        for member in archive.getmembers():
            # Names are POSIX paths, but on Windows a backslash separates folders too and a colon
            # starts a drive ("package/C:/x") or a file's hidden stream: such a name can write
            # outside the folder, and real packages have none.
            if "\\" in member.name or ":" in member.name:
                continue
            parts = PurePosixPath(member.name).parts
            if not parts or parts[0] != "package" or ".." in parts or member.name.startswith("/"):
                continue
            if not (member.isfile() or member.isdir()):
                continue  # no links or devices
            target = destination.joinpath(*parts[1:])
            if not target.resolve().is_relative_to(inside):
                raise InstallError(f"the package has a file outside its folder: {member.name}")
            if member.isdir():
                target.mkdir(parents=True, exist_ok=True)
                continue
            target.parent.mkdir(parents=True, exist_ok=True)
            source = archive.extractfile(member)
            if source is None:
                continue
            with source, target.open("wb") as handle:
                shutil.copyfileobj(source, handle)


def install_package(
    requirement: str,
    tools_dir: Path,
    *,
    fetch: Fetch = _fetch,
    registries: tuple[str, ...] = (),
    pinned: Mapping[str, str] = PINNED_INTEGRITY,
) -> str:
    """Install ``name@version``, a release pinned with its hash, into the tools folder; returns
    the version."""
    integrity = pinned.get(requirement)
    at = requirement.rfind("@")
    if integrity is None or at <= 0:
        raise InstallError(f"{requirement} is not a release pinned with its hash")
    name, version = requirement[:at], requirement[at + 1 :]
    errors: list[str] = []
    for registry in registries or REGISTRIES:
        try:
            raw = fetch(f"{registry}/{name}", {"Accept": "application/vnd.npm.install-v1+json"})
            metadata = json.loads(raw)
            dist = metadata["versions"][version]["dist"]
            data = fetch(str(dist["tarball"]), {})
            _verify(data, integrity)
        except (httpx.HTTPError, InstallError, KeyError, ValueError, TypeError) as error:
            errors.append(f"{registry}: {error}")
            continue
        modules = tools_dir / "node_modules"
        modules.mkdir(parents=True, exist_ok=True)
        staging = Path(tempfile.mkdtemp(prefix=".install-", dir=modules))
        try:
            _unpack(data, staging)
            target = modules / name
            if target.exists():
                shutil.rmtree(target)
            staging.rename(target)
        finally:
            if staging.exists():
                shutil.rmtree(staging, ignore_errors=True)
        return version
    raise InstallError(f"could not install {requirement}: " + "; ".join(errors))


def install_server(spec: ServerSpec, tools_dir: Path, *, fetch: Fetch = _fetch) -> dict[str, str]:
    if not spec.npm:
        raise InstallError(f"{spec.name} cannot be installed from here: {spec.hint}")
    return {
        requirement: install_package(requirement, tools_dir, fetch=fetch)
        for requirement in spec.npm
    }


__all__ = ["PINNED_INTEGRITY", "REGISTRIES", "InstallError", "install_package", "install_server"]
