"""Manual relabelling of source "spam" messages (guideline in docs/dataset-plan.md).

Source spam mixes promotional messages (not fraud) with prize, refund and phishing scams (fraud).
Codes: F1-F4 -> fraud (1), N1-N3 -> not fraud (0), U -> uncertain (left out).

    # 1. export the spam messages into a work file (contains message text, stays in data/raw/, not committed)
    python -m fraudguard_ml.relabel export --d1 data/raw/Dataset_5971.csv --d2 data/raw/SMSSpamCollection

    # 2. open data/raw/relabel_todo.csv in Excel / LibreOffice and fill the "code" column

    # 3. build data/relabels.csv (only hashes and labels, no text; can be committed)
    python -m fraudguard_ml.relabel import data/raw/relabel_todo.csv

    # 4. optional: agreement between two codings of the same sample (e.g. a second pass a week later)
    python -m fraudguard_ml.relabel agreement data/raw/relabel_todo.csv data/raw/relabel_second.csv
"""
from __future__ import annotations

import argparse
import hashlib
from pathlib import Path

import pandas as pd

from .data import load_d1, load_d2

FRAUD = {"F1", "F2", "F3", "F4"}
NOT_FRAUD = {"N1", "N2", "N3"}
VALID = FRAUD | NOT_FRAUD | {"U"}


def text_hash(t: str) -> str:
    return hashlib.sha256(t.encode("utf-8")).hexdigest()


def export(d1: str | None, d2: str | None, out: Path, sample: int | None = None, seed: int = 42) -> pd.DataFrame:
    frames = []
    if d1:
        frames.append(load_d1(Path(d1)))
    if d2:
        frames.append(load_d2(Path(d2)))
    if not frames:
        raise ValueError("give --d1 and/or --d2")
    df = pd.concat(frames, ignore_index=True)
    spam = df[df["source_label"].eq("spam")].copy()
    spam["text_sha256"] = spam["text"].map(text_hash)
    spam = spam.drop_duplicates("text_sha256")
    if sample:
        spam = spam.sample(n=min(sample, len(spam)), random_state=seed)
    spam["code"] = ""
    spam["note"] = ""
    todo = spam[["text_sha256", "source", "text", "code", "note"]].reset_index(drop=True)
    out.parent.mkdir(parents=True, exist_ok=True)
    todo.to_csv(out, index=False, encoding="utf-8-sig")
    return todo


def read_codes(path: Path) -> pd.DataFrame:
    df = pd.read_csv(path, dtype=str, keep_default_na=False, encoding="utf-8-sig")
    df["code"] = df["code"].str.strip().str.upper()
    bad = df[(df["code"] != "") & ~df["code"].isin(VALID)]
    if len(bad):
        raise ValueError(f"unknown codes {sorted(bad['code'].unique())} in rows {list(bad.index[:10])}")
    return df


def to_relabels(coded: pd.DataFrame) -> pd.DataFrame:
    done = coded[coded["code"].isin(FRAUD | NOT_FRAUD)]
    out = pd.DataFrame({"text_sha256": done["text_sha256"], "label": done["code"].isin(FRAUD).astype(int)})
    return out.drop_duplicates("text_sha256").reset_index(drop=True)


def cohen_kappa(a: pd.DataFrame, b: pd.DataFrame) -> dict:
    m = a[["text_sha256", "code"]].merge(b[["text_sha256", "code"]], on="text_sha256", suffixes=("_a", "_b"))
    m = m[(m["code_a"] != "") & (m["code_b"] != "")]
    if m.empty:
        raise ValueError("no message coded in both files")
    ya = m["code_a"].map(lambda c: "F" if c in FRAUD else ("N" if c in NOT_FRAUD else "U"))
    yb = m["code_b"].map(lambda c: "F" if c in FRAUD else ("N" if c in NOT_FRAUD else "U"))
    cats = sorted(set(ya) | set(yb))
    po = float((ya == yb).mean())
    pe = sum(float((ya == c).mean()) * float((yb == c).mean()) for c in cats)
    kappa = 1.0 if pe == 1 else (po - pe) / (1 - pe)
    return {"n": int(len(m)), "observed_agreement": round(po, 4), "kappa": round(kappa, 4)}


def main(argv=None) -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    e = sub.add_parser("export")
    e.add_argument("--d1"), e.add_argument("--d2")
    e.add_argument("--out", default="data/raw/relabel_todo.csv")
    e.add_argument("--sample", type=int, help="export only a random sample of this size")
    i = sub.add_parser("import")
    i.add_argument("coded"), i.add_argument("--out", default="data/relabels.csv")
    g = sub.add_parser("agreement")
    g.add_argument("first"), g.add_argument("second")
    args = ap.parse_args(argv)

    if args.cmd == "export":
        todo = export(args.d1, args.d2, Path(args.out), args.sample)
        print(f"{len(todo)} spam messages written to {args.out}; fill the 'code' column (F1-F4, N1-N3, U)")
    elif args.cmd == "import":
        coded = read_codes(Path(args.coded))
        rel = to_relabels(coded)
        Path(args.out).parent.mkdir(parents=True, exist_ok=True)
        rel.to_csv(args.out, index=False)
        left = int((coded["code"] == "").sum())
        print(f"{len(rel)} relabels -> {args.out} (fraud {int(rel['label'].sum())}, not fraud "
              f"{int((rel['label'] == 0).sum())}, uncertain {int((coded['code'] == 'U').sum())}, not coded {left})")
    else:
        print(cohen_kappa(read_codes(Path(args.first)), read_codes(Path(args.second))))


if __name__ == "__main__":
    main()
