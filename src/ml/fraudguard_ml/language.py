"""Language check and the rule-based fallback for languages the model was not trained on.

The classifier is trained on English data only (docs/dataset-plan.md). For Cyrillic text its probability is
meaningless: ordinary Russian messages can score above 0.9. Such messages are therefore scored by the
explanation rules alone, under a separate version name, so a stored result always shows how it was produced.
The weights below are expert values, not learned ones, and their quality has not been measured.
"""
from __future__ import annotations

from .indicators import Indicator

RULES_VERSION = "rules-1.0"
RULES_THRESHOLDS = {"suspicious": 0.30, "fraudulent": 0.70}
_WEIGHTS = {"high": 0.45, "medium": 0.25, "low": 0.05}
_BASE = 0.05


def is_supported(text: str) -> bool:
    """True when the letters of ``text`` are mostly Latin, i.e. the English model may be applied."""
    latin = sum(1 for ch in text if "a" <= ch.lower() <= "z")
    other = sum(1 for ch in text if ch.isalpha()) - latin
    return latin >= other


def rules_score(indicators: list[Indicator]) -> float:
    """Combine indicators as independent signals: 1 - product(1 - weight)."""
    rest = 1 - _BASE
    for i in indicators:
        rest *= 1 - _WEIGHTS[i.severity]
    return 1 - rest
