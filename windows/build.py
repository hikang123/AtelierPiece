"""Build native Windows x64 and ARM64 WebView2 executables powered by the Go game engine."""
from pathlib import Path
import os
import shutil
import struct
import subprocess
import tempfile
import zipfile

here = Path(__file__).resolve().parent
root = here.parent
out = root / "dist"


def icon_object(arch: str) -> bytes:
    png = (here / "icon.png").read_bytes()

    def pack(fmt, *values):
        return struct.pack("<" + fmt, *values)

    def directory(n):
        return pack("IIHHHH", 0, 0, 0, 0, 0, n)

    def branch(key, pos):
        return pack("II", key, 0x80000000 | pos)

    data = directory(2) + branch(3, 32) + branch(14, 56)
    data += directory(1) + branch(1, 80) + directory(1) + branch(1, 104)
    data += directory(1) + pack("II", 0, 128) + directory(1) + pack("II", 0, 144)
    group = pack("HHHBBBBHHIH", 0, 1, 1, 0, 0, 0, 0, 1, 32, len(png), 1)
    data += pack("IIII", 160, len(group), 0, 0) + pack("IIII", 180, len(png), 0, 0)
    data += group + png
    data += bytes(-len(data) % 4)
    machine, reloc = (0x8664, 3) if arch == "amd64" else (0xAA64, 2)
    head = pack("HHIIIHH", machine, 1, 0, 60 + len(data) + 20, 1, 0, 0)
    section = pack("8sIIIIIIHHI", b".rsrc", 0, 0, len(data), 60, 60 + len(data), 0, 2, 0, 0x40000040)
    refs = pack("IIHIIH", 128, 0, reloc, 144, 0, reloc)
    symbol = pack("8sIhHBBI", b".rsrc", 0, 1, 0, 3, 0, 4)
    return head + section + data + refs + symbol


if __name__ == "__main__":
    subprocess.run(["python3", str(root / "build.py"), "--server-bundle"], check=True)
    out.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        stage = Path(folder)
        shutil.copy(root / "go.mod", stage / "go.mod")
        if (root / "go.sum").exists():
            shutil.copy(root / "go.sum", stage / "go.sum")
        shutil.copy(root / "config.json", stage / "config.json")
        shutil.copy(out / "AtelierPiece-Server.html", stage / "bundle.html")
        for src in here.glob("*.go"):
            if not src.name.endswith("_test.go"):
                shutil.copy(src, stage / src.name)

        for arch, label in [("amd64", "Windows-x64"), ("arm64", "Windows-ARM64")]:
            (stage / "icon.syso").write_bytes(icon_object(arch))
            exe = out / f"AtelierPiece-{label}.exe"
            env = dict(os.environ, GOOS="windows", GOARCH=arch, CGO_ENABLED="0", GOWORK="off")
            subprocess.run(
                ["go", "build", "-trimpath", "-ldflags=-s -w -H windowsgui", "-o", str(exe), "."],
                cwd=stage,
                env=env,
                check=True,
            )
            with zipfile.ZipFile(exe.with_suffix(".zip"), "w", zipfile.ZIP_DEFLATED) as z:
                z.write(exe, "Atelier Piece.exe")
            print(f"Built {exe.name} ({exe.stat().st_size:,} bytes)")
