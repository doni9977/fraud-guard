"""Loading and preparing the datasets defined in docs/dataset-plan.md.

D1  Mendeley "SMS Phishing Dataset" (CSV with columns LABEL, TEXT, ...): smishing -> 1, ham -> 0.
D2  UCI "SMS Spam Collection" (tab-separated: label<TAB>text): ham -> 0.
Source "spam" messages are NOT used until they are relabelled with the guideline
(policy "exclude"), because promotional spam is not fraud by definition.
D3  Smishtank (external, fraud only) is used only for the external recall check (RQ2).
"""
from __future__ import annotations

import hashlib
from pathlib import Path

import numpy as np
import pandas as pd
from scipy import sparse
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.model_selection import train_test_split

from .normalize import normalize

SEED = 42


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def load_d1(path: Path) -> pd.DataFrame:
    df = pd.read_csv(path, encoding="utf-8", encoding_errors="replace")
    cols = {c.lower(): c for c in df.columns}
    label_col, text_col = cols.get("label"), cols.get("text")
    if label_col is None or text_col is None:
        raise ValueError(f"D1 must have LABEL and TEXT columns, got {list(df.columns)}")
    out = pd.DataFrame({"text": df[text_col].astype(str), "source_label": df[label_col].astype(str).str.strip().str.lower()})
    out["source"] = "D1"
    return out


def load_d2(path: Path) -> pd.DataFrame:
    df = pd.read_csv(path, sep="\t", header=None, names=["source_label", "text"], quoting=3, encoding="utf-8",
                     encoding_errors="replace")
    df["source_label"] = df["source_label"].str.strip().str.lower()
    df["source"] = "D2"
    return df[["text", "source_label", "source"]]


def load_d3(path: Path) -> pd.DataFrame:
    path = Path(path)
    if path.suffix.lower() in {".xlsx", ".xls"}:
        df = pd.read_excel(path)
    elif path.suffix.lower() == ".json":
        df = pd.read_json(path)
    else:
        df = pd.read_csv(path, encoding="utf-8", encoding_errors="replace")
    # The official file has "Fulltext" (screen text with date and header lines) and "MainText" (the message itself).
    names = {str(c).strip().lower(): c for c in df.columns}
    text_col = next((names[n] for n in ("maintext", "text", "message", "body", "msg", "sms", "content") if n in names), None)
    if text_col is None:
        raise ValueError(f"D3 needs a text column, got {list(df.columns)}")
    text = df[text_col].dropna().astype(str).str.strip()
    text = text[text != ""].reset_index(drop=True)
    return pd.DataFrame({"text": text, "label": 1, "source": "D3"})


def apply_label_policy(df: pd.DataFrame, spam_policy: str = "exclude", relabels: pd.DataFrame | None = None) -> pd.DataFrame:
    """Map source labels to fraud (1) / not fraud (0).

    ``relabels`` (optional) has columns text_sha256, label (0/1) or code U, produced by manual relabelling.
    """
    df = df.copy()
    mapping = {"ham": 0, "smishing": 1}
    df["label"] = df["source_label"].map(mapping)
    is_spam = df["source_label"].eq("spam")
    if relabels is not None and len(relabels):
        key = df["text"].map(lambda t: hashlib.sha256(t.encode("utf-8")).hexdigest())
        lookup = dict(zip(relabels["text_sha256"], relabels["label"]))
        manual = key.map(lookup)
        df.loc[is_spam & manual.isin([0, 1, "0", "1"]), "label"] = manual[is_spam & manual.isin([0, 1, "0", "1"])].astype(int)
    elif spam_policy != "exclude":
        raise ValueError("only spam_policy='exclude' is allowed without manual relabels")
    return df.dropna(subset=["label"]).astype({"label": int})


def deduplicate(df: pd.DataFrame, threshold: float = 0.85, min_chars: int = 30, block: int = 2000) -> pd.DataFrame:
    """Remove exact duplicates (after normalisation) and near-duplicates (Jaccard >= threshold on char 5-grams).

    For a near-duplicate pair the later row is dropped. Rows whose duplicates carry a different label are
    dropped completely, because the label is ambiguous.
    """
    df = df.copy()
    df["norm"] = df["text"].map(normalize)
    conflict = df.groupby("norm")["label"].transform("nunique") > 1
    df = df[~conflict].drop_duplicates("norm").reset_index(drop=True)

    long_idx = np.flatnonzero(df["norm"].str.len().to_numpy() >= min_chars)
    if len(long_idx) < 2:
        return df
    vec = CountVectorizer(analyzer="char", ngram_range=(5, 5), binary=True, dtype=np.float32)
    x = vec.fit_transform(df["norm"].iloc[long_idx])
    sizes = np.asarray(x.sum(axis=1)).ravel()
    drop: set[int] = set()
    for start in range(0, x.shape[0], block):
        inter = (x[start:start + block] @ x.T).tocoo()
        for i, j, v in zip(inter.row, inter.col, inter.data):
            gi = start + i
            if j <= gi:
                continue
            union = sizes[gi] + sizes[j] - v
            if union and v / union >= threshold:
                drop.add(int(long_idx[j]))
    return df.drop(index=sorted(drop)).reset_index(drop=True)


def split(df: pd.DataFrame, seed: int = SEED) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Stratified 70/15/15 split with a fixed seed."""
    train, rest = train_test_split(df, test_size=0.30, stratify=df["label"], random_state=seed)
    val, test = train_test_split(rest, test_size=0.50, stratify=rest["label"], random_state=seed)
    return train.reset_index(drop=True), val.reset_index(drop=True), test.reset_index(drop=True)


__all__ = ["load_d1", "load_d2", "load_d3", "apply_label_policy", "deduplicate", "split", "sha256", "sparse"]
