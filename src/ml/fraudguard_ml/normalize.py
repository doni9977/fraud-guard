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


# Latin letters written instead of Cyrillic ones in Russian spam ("3apaбoтoк", "пpuвeт"). One character replaces one
# character, so positions in the original text stay the same.
_TO_CYRILLIC = str.maketrans("aeopcxykmtbhuAEOPCXYKMTBHiI", "аеорсхукмтвниАЕОРСХУКМТВНіІ")
_CYRILLIC_WORD = re.compile(r"[^\W_]*[\u0400-\u04ff][^\W_]*")
_THREE_AS_Z = re.compile(r"^3(?=[^\W\d_]{3})")
_LATIN_LOOKALIKES = frozenset("aeopcxykmtbhui")
_CYRILLIC_LOOKALIKES = frozenset("аеорсхукмтвниі")


def is_mostly_latin(text: str) -> bool:
    """True when the text is written in Latin script. Letters that look the same in both scripts do not count,
    unless there are no others: spam mixes them on purpose."""
    latin = cyrillic = clear_latin = clear_cyrillic = 0
    for ch in text.lower():
        if "a" <= ch <= "z":
            latin += 1
            clear_latin += ch not in _LATIN_LOOKALIKES
        elif ch.isalpha():
            cyrillic += 1
            clear_cyrillic += ch not in _CYRILLIC_LOOKALIKES
    if clear_latin or clear_cyrillic:
        return clear_latin >= clear_cyrillic
    return latin >= cyrillic


def restore_cyrillic(text: str) -> str:
    """Replace Latin lookalikes inside words that contain Cyrillic letters; the length does not change."""
    return _CYRILLIC_WORD.sub(lambda m: _THREE_AS_Z.sub("з", m.group(0)).translate(_TO_CYRILLIC), text)


def normalize(text: str) -> str:
    """Return a lower-cased, token-replaced version of ``text`` for the model."""
    if not isinstance(text, str):
        raise TypeError("text must be a string")
    s = unicodedata.normalize("NFKC", text)
    s = _ZERO_WIDTH.sub("", s)
    s = s.translate(_HOMOGLYPHS) if is_mostly_latin(s) else restore_cyrillic(s)
    s = EMAIL_RE.sub(" <email> ", s)
    s = URL_RE.sub(" <url> ", s)
    s = PHONE_RE.sub(" <phone> ", s)
    s = NUMBER_RE.sub(" <num> ", s)
    s = s.lower()
    return SPACES_RE.sub(" ", s).strip()
