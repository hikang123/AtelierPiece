"""Build portable single-file dist/AtelierPiece.html, Windows server bundle, and app icons."""
import base64
import json
import math
import os
import re
import struct
import sys
import zlib
from pathlib import Path

root = Path(__file__).resolve().parent
os.chdir(root)
out = root / "dist"
out.mkdir(exist_ok=True)
sys.path.insert(0, str(root))
from game.engine import PAINTINGS


def write_png(path: Path, width: int, height: int, rgba_bytes: bytes):
    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(rgba_bytes[y * stride : (y + 1) * stride])
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png)


def generate_icon_png(path: Path, size: int):
    buf = bytearray(size * size * 4)
    s = float(size)
    for y in range(size):
        ny = (y + 0.5) / s
        for x in range(size):
            nx = (x + 0.5) / s
            rx = max(0.0, abs(nx - 0.5) - 0.26)
            ry = max(0.0, abs(ny - 0.5) - 0.26)
            d_box = math.hypot(rx, ry) - 0.20
            alpha = max(0.0, min(1.0, 0.5 - d_box * s * 0.8))
            if alpha <= 0.0:
                continue
            t = nx * 0.45 + ny * 0.55
            r = 34 * (1 - t) + 19 * t
            g = 91 * (1 - t) + 51 * t
            b = 148 * (1 - t) + 87 * t
            if -0.045 < d_box < 0.0:
                r, g, b = 242, 214, 162
            in_body = 0.28 <= nx <= 0.70 and 0.32 <= ny <= 0.72
            in_top_tab = math.hypot(nx - 0.49, ny - 0.30) < 0.095
            in_right_tab = math.hypot(nx - 0.72, ny - 0.52) < 0.095
            in_left_blank = math.hypot(nx - 0.30, ny - 0.52) < 0.085
            in_bottom_blank = math.hypot(nx - 0.49, ny - 0.71) < 0.085
            if (in_body or in_top_tab or in_right_tab) and not (in_left_blank or in_bottom_blank):
                pt = (nx - 0.28) * 0.8 + (ny - 0.28) * 0.8
                r = 242 * (1 - pt * 0.5) + 200 * (pt * 0.5)
                g = 178 * (1 - pt * 0.6) + 90 * (pt * 0.6)
                b = 99 * (1 - pt * 0.6) + 56 * (pt * 0.6)
                if math.hypot(nx - 0.49, ny - 0.51) < 0.065:
                    r, g, b = 255, 246, 229
            idx = (y * size + x) * 4
            buf[idx] = int(max(0, min(255, r)))
            buf[idx + 1] = int(max(0, min(255, g)))
            buf[idx + 2] = int(max(0, min(255, b)))
            buf[idx + 3] = int(max(0, min(255, alpha * 255)))
    write_png(path, size, size, bytes(buf))


def build_html(include_offline: bool, target_name: str):
    config = json.loads((root / "config.json").read_text(encoding="utf-8-sig"))
    logo_b64 = "data:image/svg+xml;base64," + base64.b64encode((root / "web/logo.svg").read_bytes()).decode()
    html = (root / "web/index.html").read_text(encoding="utf-8")
    css = (root / "web/style.css").read_text(encoding="utf-8")
    html = html.replace("logo.svg", logo_b64)
    html = re.sub(r'<link rel="stylesheet" href="style\.css"\s*/?>', lambda _: f"<style>\n{css}\n</style>", html)
    html = re.sub(r'<script defer src="(?:audio|paintings|app)\.js"></script>\s*', "", html)

    parts = []
    if include_offline:
        cfg_json = json.dumps(config, ensure_ascii=False).replace("<", "\\u003c")
        arts_json = json.dumps(PAINTINGS, ensure_ascii=False).replace("<", "\\u003c")
        parts.append((root / "web/offline.js").read_text(encoding="utf-8"))
        parts.append(f"const offline = localGame({cfg_json}, {arts_json});")
    parts.extend([
        (root / "web/audio.js").read_text(encoding="utf-8"),
        (root / "web/paintings.js").read_text(encoding="utf-8"),
        (root / "web/app.js").read_text(encoding="utf-8"),
    ])
    html = html.replace("</body>", "<script>\n" + "\n;\n".join(parts) + "\n</script>\n</body>")
    target = out / target_name
    target.write_text(html, encoding="utf-8")
    print(f"Built {target.relative_to(root)} ({target.stat().st_size:,} bytes)")


if __name__ == "__main__":
    if "--server-bundle" in sys.argv:
        build_html(False, "AtelierPiece-Server.html")
    else:
        build_html(True, "AtelierPiece.html")
    generate_icon_png(root / "macos/Icon.png", 512)
    generate_icon_png(root / "windows/icon.png", 256)
    print("Generated macos/Icon.png and windows/icon.png")
