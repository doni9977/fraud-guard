"""Download the public datasets D1-D3 into data/raw/ (run from src/ml).

    python scripts/download_data.py            # download what can be downloaded automatically
    python scripts/download_data.py --check    # only check which files are present

Only the Python standard library is used. Files that cannot be downloaded automatically
(site changes, sign-in, blocked network) are reported with the official page to open in a browser;
put the file into data/raw/ and run the script again with --check.
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import re
import sys
import urllib.error
import urllib.request
import zipfile
from datetime import datetime, timezone
from pathlib import Path

RAW = Path(__file__).resolve().parents[1] / "data" / "raw"
UA = {"User-Agent": "fraudguard-dataset-downloader/1.0 (academic project)"}

D1_PAGE = "https://data.mendeley.com/datasets/f45bkkt8pr/1"
D1_API = "https://data.mendeley.com/public-api/datasets/f45bkkt8pr/files?folder_id=root&version=1"
D2_PAGE = "https://archive.ics.uci.edu/dataset/228/sms+spam+collection"
D2_ZIP = "https://archive.ics.uci.edu/static/public/228/sms+spam+collection.zip"
D3_PAGE = "https://smishtank.com/dataset"  # opens only from the menu of the site (Dataset -> Download CSV)
D3_CSV = "https://smishtank.com/analysisdataset.csv"

TARGETS = {
    "D1": ("Dataset_5971.csv", D1_PAGE),
    "D2": ("SMSSpamCollection", D2_PAGE),
    "D3": ("smishtank.csv", D3_PAGE),
}


def get(url: str, timeout: int = 60) -> bytes:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def download_d2() -> Path:
    data = get(D2_ZIP)
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        name = next(n for n in z.namelist() if n.endswith("SMSSpamCollection"))
        content = z.read(name)
    out = RAW / "SMSSpamCollection"
    out.write_bytes(content)
    lines = content.decode("utf-8", errors="replace").strip().splitlines()
    assert len(lines) > 5000 and lines[0].split("\t")[0] in {"ham", "spam"}, "unexpected D2 format"
    return out


def download_d1() -> Path:
    files = json.loads(get(D1_API))
    names = [f.get("filename", "") for f in files]
    f = next((f for f in files if re.fullmatch(r"dataset_5971\.(csv|zip)", f.get("filename", "").lower())), None)
    if f is None:
        raise RuntimeError(f"no Dataset_5971 file in the Mendeley file list: {names}")
    url = f.get("content_details", {}).get("download_url")
    if not url:
        raise RuntimeError("Mendeley API returned no download_url")
    data = get(url)
    if f["filename"].lower().endswith(".zip"):  # the CSV is published inside an archive
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            inner = next((n for n in z.namelist() if n.lower().endswith("dataset_5971.csv")), None)
            if inner is None:
                raise RuntimeError(f"no Dataset_5971.csv in the archive: {z.namelist()}")
            data = z.read(inner)
    header = data[:200].decode("utf-8", errors="replace").lower()
    if "label" not in header or "text" not in header:
        raise RuntimeError(f"{f['filename']} has no LABEL/TEXT header")
    out = RAW / "Dataset_5971.csv"
    out.write_bytes(data)
    return out


def download_d3() -> Path:
    data = get(D3_CSV)
    if "maintext" not in data[:400].decode("utf-8", errors="replace").lower():
        raise RuntimeError("unexpected D3 format")
    out = RAW / "smishtank.csv"
    out.write_bytes(data)
    return out


def present() -> dict:
    found = {}
    for key, (name, _) in TARGETS.items():
        cands = [RAW / name] + ([RAW / "smishtank.xlsx"] if key == "D3" else [])
        found[key] = next((c for c in cands if c.exists()), None)
    return found


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="do not download, only check the files")
    ap.add_argument("--force", action="store_true", help="download again even if a file exists")
    args = ap.parse_args(argv)
    RAW.mkdir(parents=True, exist_ok=True)

    if not args.check:
        for key, fn in (("D1", download_d1), ("D2", download_d2), ("D3", download_d3)):
            if present()[key] and not args.force:
                print(f"{key}: already present, skipped")
                continue
            try:
                print(f"{key}: saved {fn().name}")
            except (urllib.error.URLError, RuntimeError, OSError, AssertionError, StopIteration, ValueError) as e:
                print(f"{key}: automatic download failed ({e}).\n    Open {TARGETS[key][1]} in a browser, download the file "
                      f"and save it as data/raw/{TARGETS[key][0]}")

    found = present()
    manifest = {"checked_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "files": {}}
    for key, path in found.items():
        if path:
            data = path.read_bytes()
            manifest["files"][key] = {"file": path.name, "bytes": len(data), "sha256": sha256(data),
                                      "source": TARGETS[key][1]}
            print(f"{key}: OK  {path.name}  {len(data):,} bytes  sha256={sha256(data)[:16]}…")
        else:
            print(f"{key}: MISSING  expected data/raw/{TARGETS[key][0]}  ({TARGETS[key][1]})")
    (RAW / "MANIFEST.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    if found["D1"] and found["D2"]:
        cmd = f"python -m fraudguard_ml.train --d1 data/raw/{found['D1'].name} --d2 data/raw/{found['D2'].name}"
        if found["D3"]:
            cmd += f" --d3 data/raw/{found['D3'].name}"
        print("\nNext step:\n  " + cmd + " --out artifacts")
        return 0
    print("\nD1 and D2 are required for training (D3 only for the external check).")
    return 1


if __name__ == "__main__":
    sys.exit(main())
