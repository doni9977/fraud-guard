"""Render every Mermaid block in diagrams/source/*.md to SVG and PNG in diagrams/exports/.

Usage (from the repository root):
    npm install -g @mermaid-js/mermaid-cli
    python diagrams/export_diagrams.py

The first block of a file is exported as <name>.svg/.png; further blocks get the
suffix listed in SUFFIXES (or -2, -3, ...).
"""
import json
import os
import pathlib
import re
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "source"
OUT = ROOT / "exports"
SUFFIXES = {
    "sequence-diagram": ["", "-ingest"],
    "data-flow": ["", "-model-pipeline"],
}
MMDC = os.environ.get("MMDC", "mmdc")


def main() -> int:
    OUT.mkdir(exist_ok=True)
    config = {"theme": "default", "themeVariables": {"fontFamily": "Arial"}}
    puppeteer = {"args": ["--no-sandbox"]}
    if os.environ.get("CHROME_PATH"):
        puppeteer["executablePath"] = os.environ["CHROME_PATH"]
    with tempfile.TemporaryDirectory() as tmp:
        cfg = pathlib.Path(tmp, "config.json")
        cfg.write_text(json.dumps(config))
        pcfg = pathlib.Path(tmp, "puppeteer.json")
        pcfg.write_text(json.dumps(puppeteer))
        for md in sorted(SRC.glob("*.md")):
            blocks = re.findall(r"```mermaid\n(.*?)```", md.read_text(encoding="utf-8"), re.S)
            names = SUFFIXES.get(md.stem, [""])
            for i, block in enumerate(blocks):
                suffix = names[i] if i < len(names) else f"-{i + 1}"
                name = md.stem + suffix
                mmd = pathlib.Path(tmp, name + ".mmd")
                mmd.write_text(block, encoding="utf-8")
                for ext, extra in (("svg", []), ("png", ["-s", "2", "-b", "white"])):
                    target = OUT / f"{name}.{ext}"
                    subprocess.run(
                        [MMDC, "-i", str(mmd), "-o", str(target), "-c", str(cfg), "-p", str(pcfg), *extra],
                        check=True,
                    )
                print("exported", name)
    return 0


if __name__ == "__main__":
    sys.exit(main())
