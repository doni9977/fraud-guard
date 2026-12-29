"""How a message is scored in each language.

English   the model trained on D1 + D2.
Russian   the larger of two scores: the Russian model (trained on Telegram spam that promises income, D4) and the
          indicator rules. The model does not know "Mum, I had an accident" or a fake bank call, the rules do.
Kazakh    the indicator rules alone, because no labelled Kazakh data was found.

The weights of the rules are expert values, not learned ones. Their thresholds are the defaults of FR-2 and belong to
the weights, so the combined Russian score uses the same 0.30 / 0.70 and is not tuned on D4.
"""
from __future__ import annotations

import re

from .indicators import Indicator
from .normalize import is_mostly_latin

RULES_VERSION = "rules-1.1"
RULES_THRESHOLDS = {"suspicious": 0.30, "fraudulent": 0.70}
_WEIGHTS = {"high": 0.60, "medium": 0.25, "low": 0.05}
_BASE = 0.05
_WORD = re.compile(r"[^\W\d_]+")
_KAZAKH = re.compile("[әғқңөұүһ]", re.I)  # without "і": spam writes a Latin "i" instead of the Russian "и"


def detect_language(text: str) -> str:
    """"en" for Latin script, "kk" when at least a tenth of the words have Kazakh letters, otherwise "ru"."""
    if is_mostly_latin(text):
        return "en"
    words = _WORD.findall(text)
    return "kk" if 10 * sum(1 for w in words if _KAZAKH.search(w)) >= max(1, len(words)) else "ru"


def rules_score(indicators: list[Indicator]) -> float:
    """Combine indicators as independent signals: 1 - product(1 - weight)."""
    rest = 1 - _BASE
    for i in indicators:
        rest *= 1 - _WEIGHTS[i.severity]
    return 1 - rest
