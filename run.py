"""Run Atelier Piece from VS Code or any Python 3 terminal."""
import json
import os
import pathlib
import shutil
import subprocess
import sys
import webbrowser

ROOT = pathlib.Path(__file__).resolve().parent
if __name__ == "__main__":
    if not shutil.which("go"):
        sys.exit("Install Go 1.22+ from https://go.dev/dl/ and restart.")
    os.chdir(ROOT)
    os.environ["ATELIER_PYTHON"] = sys.executable
    os.environ["CGO_ENABLED"] = "0"
    binary = ROOT / ("atelier-piece.exe" if os.name == "nt" else "atelier-piece")
    subprocess.run(["go", "build", "-o", str(binary), "."], check=True)
    try:
        status = subprocess.call([str(binary)])
        if status == 72:
            subprocess.run([sys.executable, "build.py"], check=True)
            page = (ROOT / "dist" / "AtelierPiece.html").as_uri()
            print("Local port unavailable. Offline mode:", page, flush=True)
            settings = json.loads((ROOT / "config.json").read_text(encoding="utf-8-sig"))
            if settings.get("openBrowser", True) and not os.getenv("ATELIER_NO_BROWSER"):
                webbrowser.open(page)
        else:
            sys.exit(status)
    except KeyboardInterrupt:
        pass
