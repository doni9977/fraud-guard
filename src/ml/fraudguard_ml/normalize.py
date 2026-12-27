"""Text normalisation used before feature extraction (docs/dataset-plan.md, step 2).

The original text is kept for explanations; the normalised text is what the model sees.
"""
from __future__ import annotations

import re
import unicodedata

# Cyrillic letters that look like Latin ones (homoglyphs used to evade keyword filters).
_HOMOGLYPHS = str.maketrans({
    "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "х": "x", "у": "y", "к": "k", "м": "m", "т": "t", "в": "b", "н": "h",
    "А": "A", "Е": "E", "О": "O", "Р": "P", "С": "C", "Х": "X", "У": "Y", "К": "K", "М": "M", "Т": "T", "В": "B", "Н": "H",
})
_ZERO_WIDTH = re.compile("[\u200b\u200c\u200d\u2060\ufeff]")
# Links: with a scheme or www; a domain with a path (any zone); a bare domain only in well-known zones, because
# "see you.thanks" without a space is common in SMS. The look-behind keeps the domain of an e-mail out.
_BARE_ZONES = ("com|net|org|gov|edu|info|biz|ru|kz|uk|eu|de|cn|cc|co|io|ly|gl|gd|xyz|top|icu|vip|buzz|site|online|website|"
               "shop|club|mobi|app|dev|tk|ml|ga|cf|gq|pw|ws|tv|рф|қаз")
URL_RE = re.compile(
    r"(?:https?://|www\.)\S+"
    r"|(?<![@\w.-])(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}/\S*"
    rf"|(?<![@\w.-])(?:[\w-]+\.)+(?:{_BARE_ZONES})\b", re.I)
EMAIL_RE = re.compile(r"\b[\w.+-]{1,64}@[\w-]{1,63}\.[\w.]+\b")
PHONE_RE = re.compile(r"(?:\+?\d[\d\s\-()]{7,}\d)")
NUMBER_RE = re.compile(r"\b\d+\b")
SPACES_RE = re.compile(r"\s+")


def _is_mostly_latin(text: str) -> bool:
    latin = sum(1 for ch in text if "a" <= ch.lower() <= "z")
    cyrillic = sum(1 for ch in text if "\u0400" <= ch <= "\u04ff")
    return latin >= cyrillic


def normalize(text: str) -> str:
    """Return a lower-cased, token-replaced version of ``text`` for the model."""
    if not isinstance(text, str):
        raise TypeError("text must be a string")
    s = unicodedata.normalize("NFKC", text)
    s = _ZERO_WIDTH.sub("", s)
    if _is_mostly_latin(s):
        s = s.translate(_HOMOGLYPHS)
    s = EMAIL_RE.sub(" <email> ", s)
    s = URL_RE.sub(" <url> ", s)
    s = PHONE_RE.sub(" <phone> ", s)
    s = NUMBER_RE.sub(" <num> ", s)
    s = s.lower()
    return SPACES_RE.sub(" ", s).strip()
