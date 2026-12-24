#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
python3 build.py
sdk="${SDKROOT:-/Library/Developer/CommandLineTools/SDKs/MacOSX.sdk}"
if [ ! -d "$sdk" ]; then sdk="$(xcrun --show-sdk-path)"; fi
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

app="$tmp/Atelier Piece.app"
res="$app/Contents/Resources"
icons="$tmp/AtelierPiece.iconset"
mkdir -p "$res" "$app/Contents/MacOS" "$icons"

clang -isysroot "$sdk" -arch arm64 -arch x86_64 -mmacosx-version-min=13.0 -O2 -fobjc-arc \
  -framework Cocoa -framework WebKit macos/main.m -o "$app/Contents/MacOS/AtelierPiece"

cp macos/Info.plist "$app/Contents/"
cp dist/AtelierPiece.html "$res/"

for size in 16 32 128 256; do
  sips -z "$size" "$size" macos/Icon.png --out "$icons/icon_${size}x${size}.png" >/dev/null
  sips -z "$((size*2))" "$((size*2))" macos/Icon.png --out "$icons/icon_${size}x${size}@2x.png" >/dev/null
done
cp macos/Icon.png "$icons/icon_512x512.png"

python3 - "$icons" "$res/AtelierPiece.icns" <<'ICON'
from pathlib import Path
import sys, struct
source, target = map(Path, sys.argv[1:])
def chunk(key, blob):
    return struct.pack(">4sI", key.encode(), len(blob) + 8) + blob
parts = []
for size, normal, retina in [(16,"icp4","ic11"), (32,"icp5","ic12"), (128,"ic07","ic13"), (256,"ic08","ic14")]:
    for key, suffix in [(normal,""), (retina,"@2x")]:
        data = (source / f"icon_{size}x{size}{suffix}.png").read_bytes()
        assert data[1:4] == b"PNG"
        parts.append(chunk(key, data))
parts.append(chunk("ic09", (source / "icon_512x512.png").read_bytes()))
target.write_bytes(chunk("icns", b"".join(parts)))
ICON

plutil -lint "$app/Contents/Info.plist"
codesign --force --sign - "$app"
codesign --verify --strict --all-architectures --verbose "$app"
rm -rf "dist/Atelier Piece.app" "dist/AtelierPiece-macOS.zip"
ditto -c -k --keepParent --norsrc "$app" "$tmp/AtelierPiece-macOS.zip"
ditto "$app" "dist/Atelier Piece.app"
mv "$tmp/AtelierPiece-macOS.zip" dist/
echo "Built dist/Atelier Piece.app and dist/AtelierPiece-macOS.zip"
