"""Build the macOS desktop app for Apple silicon: a disk image and a zip, signed ad hoc.

Runs on a Mac with Apple silicon (the public CI uses macos-latest). The Python engine is frozen the
same way as for Windows and placed in the app's Resources; electron-builder signs the whole app ad
hoc ("-"), which Apple silicon requires before any code runs. The app is not notarized: the first
time it is opened, macOS asks the user to allow it (System Settings > Privacy & Security).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import pickle
import platform
import shutil
import subprocess
import sys
from pathlib import Path

import build_electron_release as release

PROJECT_ROOT = Path(__file__).resolve().parents[1]
DESKTOP_ROOT = PROJECT_ROOT / "desktop"
SIDECAR_PATH = DESKTOP_ROOT / "build" / "sidecar-macos" / "agent-workspace-ui-gateway"
PRODUCT_NAME = "AgentWorkspace"
INVENTORY_NAME = "SHA256SUMS.txt"
_MACHO_64_MAGIC = b"\xcf\xfa\xed\xfe"  # 0xfeedfacf, little-endian
_FAT_MAGIC = b"\xca\xfe\xba\xbe"
_CPU_TYPE_ARM64 = 0x0100000C
_FORBIDDEN_SUFFIXES = frozenset({".map", ".pdb"})
_FORBIDDEN_NAMES = frozenset({".env", ".env.local", "secrets.json", "credentials.json"})
# What the frozen engine is asked to do once it is inside the app: load the whole gateway, seal a
# key with AES-GCM (its native library) and name the processor it runs on.
_SMOKE_EXPRESSION = (
    "(__import__('agent_workspace.ui_gateway.server'),"
    " len(__import__('cryptography.hazmat.primitives.ciphers.aead', fromlist=['AESGCM'])"
    ".AESGCM.generate_key(bit_length=256)),"
    " __import__('platform').machine())[1:]"
)


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        while chunk := stream.read(1024 * 1024):
            digest.update(chunk)
    return digest.hexdigest()


def _is_arm64_macho(path: Path) -> bool:
    """A 64-bit Mach-O for arm64, or a universal file with an arm64 slice."""
    try:
        with path.open("rb") as stream:
            header = stream.read(8)
            if header[:4] == _MACHO_64_MAGIC:
                return int.from_bytes(header[4:8], "little") == _CPU_TYPE_ARM64
            if header[:4] == _FAT_MAGIC:
                count = int.from_bytes(header[4:8], "big")
                for _ in range(min(count, 16)):
                    entry = stream.read(20)
                    if len(entry) == 20 and int.from_bytes(entry[:4], "big") == _CPU_TYPE_ARM64:
                        return True
    except OSError:
        return False
    return False


def _listing(folder: Path) -> set[str]:
    """The paths under folder, symbolic links included, relative to it; signing's own
    _CodeSignature folders (which codesign adds to a framework) are left out."""
    return {
        path.relative_to(folder).as_posix()
        for path in folder.rglob("*")
        if "_CodeSignature" not in path.relative_to(folder).parts
    }


def _run(command: list[str], cwd: Path) -> None:
    subprocess.run(command, cwd=cwd, check=True)


def _frameworks_keep_links(runtime: Path) -> bool:
    """A framework in the runtime (Python.framework, from a python.org Python) still has the
    symbolic links of its bundle; codesign refuses one whose links were copied as files."""
    return all(
        (framework / "Versions" / "Current").is_symlink()
        for framework in runtime.glob("*.framework")
    )


def _restage_runtime(sidecar: Path) -> None:
    """_freeze_sidecar copies the runtime with symbolic links resolved: copy it again with them."""
    produced = PROJECT_ROOT / "build" / "electron-sidecar" / "dist" / sidecar.name / "_internal"
    staged = sidecar.parent / "_internal"
    if not produced.is_dir():
        raise RuntimeError(f"PyInstaller output is missing: {produced}")
    shutil.rmtree(staged)
    shutil.copytree(produced, staged, symlinks=True)
    if not _frameworks_keep_links(staged):
        raise RuntimeError(f"a framework in the frozen engine lost its symbolic links: {staged}")


def _stage_sidecar() -> Path:
    """Freeze the engine into desktop/build/sidecar-macos unless the staged one is current."""
    sidecar = SIDECAR_PATH
    source_digest = release._compute_sidecar_source_digest()
    runtime = sidecar.parent / "_internal"
    fresh = (
        sidecar.is_file()
        and runtime.is_dir()
        and _frameworks_keep_links(runtime)
        and release._read_sidecar_digest(sidecar) == source_digest
    )
    if not fresh or os.environ.get("AGENT_WORKSPACE_FREEZE_SIDECAR") == "1":
        release._freeze_sidecar(sidecar, source_digest)
        _restage_runtime(sidecar)
    if not _is_arm64_macho(sidecar):
        raise RuntimeError(f"frozen engine is not an arm64 Mach-O executable: {sidecar}")
    if any(marker in sidecar.read_bytes() for marker in release._FORBIDDEN_SIDECAR_MARKERS):
        raise RuntimeError("frozen engine contains a forbidden Qt runtime marker")
    return sidecar


def _check_app(app: Path, staged_sidecar: Path) -> None:
    contents = app / "Contents"
    resources = contents / "Resources"
    required = (
        contents / "MacOS" / PRODUCT_NAME,
        resources / "app.asar",
        resources / "icon.png",
        resources / "LICENSE",
        resources / "THIRD_PARTY_NOTICES.md",
        resources / "skills" / "official" / "skill-pack.json",
        resources / "sidecar" / staged_sidecar.name,
    )
    missing = [str(path.relative_to(app)) for path in required if not path.is_file()]
    if missing or not (resources / "sidecar" / "_internal").is_dir():
        raise RuntimeError(f"macOS app is incomplete: {missing or ['sidecar/_internal']}")
    if not _frameworks_keep_links(resources / "sidecar" / "_internal"):
        raise RuntimeError("a framework in the packaged engine lost its symbolic links")
    if not _is_arm64_macho(contents / "MacOS" / PRODUCT_NAME):
        raise RuntimeError("macOS app executable is not built for arm64")
    # electron-builder signs every program in the app again, so the bytes differ from the staged
    # engine; the same files must be there, and the engine must still be for arm64.
    if not _is_arm64_macho(resources / "sidecar" / staged_sidecar.name):
        raise RuntimeError("packaged engine is not an arm64 Mach-O executable")
    if _listing(resources / "sidecar" / "_internal") != _listing(
        staged_sidecar.parent / "_internal"
    ):
        raise RuntimeError("packaged engine runtime differs from the freshly staged one")
    if (resources / "sidecar" / "agent-workspace-ui-gateway.exe").exists():
        raise RuntimeError("macOS app contains the Windows engine")
    for path in app.rglob("*"):
        name = path.name.casefold()
        if path.is_file() and (
            path.suffix.casefold() in _FORBIDDEN_SUFFIXES
            or name in _FORBIDDEN_NAMES
            or ".env." in name
        ):
            raise RuntimeError(f"development or secret-like file in the app: {path}")


def _check_signature(app: Path) -> None:
    """Apple silicon runs nothing unsigned: every part of the app carries an ad hoc signature."""
    _run(["codesign", "--verify", "--deep", "--verbose=2", str(app)], app.parent)
    details = subprocess.run(
        ["codesign", "--display", "--verbose=2", str(app)],
        capture_output=True,
        text=True,
        check=True,
    )
    if "Signature=adhoc" not in details.stderr + details.stdout:
        raise RuntimeError("macOS app is not signed ad hoc")


def _smoke_test_engine(bundled_sidecar: Path) -> None:
    """Start the engine from inside the app the way a tool call does and check what it reports."""
    request = pickle.dumps((eval, (_SMOKE_EXPRESSION,)), protocol=pickle.HIGHEST_PROTOCOL)
    completed = subprocess.run(
        [str(bundled_sidecar), "--agent-workspace-tool-worker"],
        input=len(request).to_bytes(8, "big") + request,
        capture_output=True,
        timeout=180,
        check=False,
    )
    output = completed.stdout
    size = int.from_bytes(output[:8], "big") if len(output) >= 8 else -1
    if completed.returncode != 0 or size != len(output) - 8:
        raise RuntimeError(
            f"engine smoke test failed (exit {completed.returncode}): "
            f"{completed.stderr.decode('utf-8', 'replace')[-2000:]}"
        )
    # The answer comes from the engine this build just made, not from outside input.
    result = pickle.loads(output[8:])
    if result != ("ok", (32, "arm64")):
        raise RuntimeError(f"engine smoke test returned {result!r}")


def build_release(output_directory: Path) -> Path:
    """Build the disk image and zip into output_directory, with their SHA-256 sums."""
    if sys.platform != "darwin" or platform.machine() != "arm64":
        raise RuntimeError("the macOS release is built on a Mac with Apple silicon")
    if not (DESKTOP_ROOT / "node_modules").is_dir():
        raise RuntimeError("Electron dependencies are missing; run `npm ci` in desktop/")
    sidecar = _stage_sidecar()
    desktop_digest = release._compute_desktop_source_digest()
    dist = DESKTOP_ROOT / "dist"
    if dist.exists():
        shutil.rmtree(dist)
    _run(["npm", "run", "package:mac"], DESKTOP_ROOT)
    if release._compute_desktop_source_digest() != desktop_digest:
        raise RuntimeError("desktop sources changed during packaging")
    app = dist / "mac-arm64" / f"{PRODUCT_NAME}.app"
    if not app.is_dir():
        raise RuntimeError(f"electron-builder did not produce {app}")
    _check_app(app, sidecar)
    _check_signature(app)
    _smoke_test_engine(app / "Contents" / "Resources" / "sidecar" / sidecar.name)

    release._project_version()  # Python and Electron versions agree
    package = json.loads((DESKTOP_ROOT / "package.json").read_text(encoding="utf-8"))
    version = package["version"]  # what electron-builder puts in the file names
    output_directory = output_directory.absolute()
    if output_directory.exists():
        shutil.rmtree(output_directory)
    output_directory.mkdir(parents=True)
    artifacts = []
    for suffix in ("dmg", "zip"):
        name = f"{PRODUCT_NAME}-{version}-mac-arm64.{suffix}"
        source = dist / name
        if not source.is_file():
            raise RuntimeError(f"electron-builder did not produce {source}")
        artifacts.append(Path(shutil.copy2(source, output_directory / name)))
    (output_directory / INVENTORY_NAME).write_text(
        "".join(f"{_sha256(path)}  {path.name}\n" for path in artifacts), encoding="utf-8"
    )
    return output_directory


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build the macOS (Apple silicon) release")
    parser.add_argument("--output-dir", type=Path, default=PROJECT_ROOT / "dist" / "macos-release")
    arguments = parser.parse_args(argv)
    print(build_release(arguments.output_dir))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
