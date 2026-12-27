"""Rule-based explanation indicators (FR-3).

Each indicator is returned only when it is actually present in the message, together with the
matching text fragment, so every indicator can be traced to the input. A message without any
match returns an empty list ("no suspicious indicators found").
"""
from __future__ import annotations

import re
from dataclasses import asdict, dataclass

from .normalize import EMAIL_RE, PHONE_RE, URL_RE


@dataclass(frozen=True)
class Indicator:
    type: str
    title: str
    evidence: str
    severity: str  # low | medium | high

    def to_dict(self) -> dict:
        return asdict(self)


_RULES: list[tuple[str, str, str, re.Pattern[str]]] = [
    ("urgency", "Urgency or threat", "medium", re.compile(
        r"\b(urgent(?:ly)?|immediately|right now|within \d+ ?(?:hours?|minutes?)|today only|last chance|act now|"
        r"suspended|blocked|locked|will be (?:closed|deactivated|blocked)|final notice|"
        r"срочно|немедленно|заблокир\w*|в течение \d+ ?(?:час\w*|минут\w*)|последн\w+ (?:шанс|предупреждение)|"
        r"шұғыл|дереу|бұғатта\w*)\b", re.I)),
    ("sensitive_info", "Request for a code, password or card data", "high", re.compile(
        r"\b(verification code|one[- ]time (?:code|password)|otp|pin|password|cvv|card number|"
        r"code from (?:the )?sms|confirm your (?:account|identity|details)|login details|"
        r"код\w* (?:из|от) (?:смс|sms)|код\w* подтверждения|парол\w*|данные карты|номер карты|пин-?код\w*|"
        r"растау код\w*|құпия ?сөз\w*|карта нөмір\w*)\b", re.I)),
    ("reward_or_prize", "Prize, refund or reward", "medium", re.compile(
        r"\b(won|winner|prize|reward|gift card|free (?:gift|entry)|claim|cash ?back|refund|bonus|lottery|"
        r"выигр\w*|приз\w{0,2}|подарок|компенсаци\w*|ұтып ал\w*|ұтыс\w*|сыйлық\w*)\b", re.I)),
    ("payment_request", "Request to pay or transfer money", "high", re.compile(
        r"\b(pay(?:ment)?|transfer|send money|fee|fine|debt|outstanding|invoice|"
        r"перевед\w*|перечисл\w*|оплат\w*|штраф\w*|задолженност\w*|аударыңыз|төлеңіз|айыппұл\w*)\b", re.I)),
    ("impersonation", "Possible impersonation of a bank, service or official", "medium", re.compile(
        r"\b(bank|security team|support team|customer service|tax office|police|courier|delivery|parcel|"
        r"post office|kaspi|halyk|egov|"
        r"банк\w*|служб\w+ (?:безопасности|поддержки)|полици\w*|курьер\w*|посылк\w*|"
        r"қауіпсіздік қызмет\w*|полиция\w*|сәлемдеме\w*)\b", re.I)),
]


def detect_indicators(text: str) -> list[Indicator]:
    """Return the indicators found in ``text`` (original, not normalised)."""
    found: list[Indicator] = []
    url = URL_RE.search(text)
    if url:
        found.append(Indicator("suspicious_url", "Contains a link", url.group(0), "high"))
    for rtype, title, severity, pattern in _RULES:
        m = pattern.search(text)
        if m:
            found.append(Indicator(rtype, title, m.group(0), severity))
    phone = PHONE_RE.search(text)
    if phone and not EMAIL_RE.search(phone.group(0)):
        found.append(Indicator("contact_number", "Asks to call or text a number", phone.group(0).strip(), "low"))
    return found
