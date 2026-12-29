"""Rule-based explanation indicators (FR-3).

Each indicator is returned only when it is actually present in the message, together with the
matching text fragment, so every indicator can be traced to the input. A message without any
match returns an empty list ("no suspicious indicators found").
"""
from __future__ import annotations

import re
from dataclasses import asdict, dataclass

from .normalize import EMAIL_RE, PHONE_RE, URL_RE, is_mostly_latin, restore_cyrillic

CYRILLIC_RE = re.compile("[\u0400-\u04ff]")


@dataclass(frozen=True)
class Indicator:
    type: str
    title: str
    evidence: str
    severity: str  # low | medium | high

    def to_dict(self) -> dict:
        return asdict(self)


# (type, title, severity, pattern)
_RULES: list[tuple[str, str, str, re.Pattern[str]]] = [
    ("urgency", "Urgency or threat", "medium", re.compile(
        r"\b(urgent(?:ly)?|immediately|right now|within \d+ ?(?:hours?|minutes?)|today only|last chance|act now|"
        r"suspended|blocked|locked|will be (?:closed|deactivated|blocked)|final notice)\b", re.I)),
    ("sensitive_info", "Request for a code, password or card data", "high", re.compile(
        r"\b(verification code|one[- ]time (?:code|password)|otp|pin|password|cvv|card number|"
        r"code from (?:the )?sms|confirm your (?:account|identity|details)|login details)\b", re.I)),
    ("reward_or_prize", "Prize, refund or reward", "medium", re.compile(
        r"\b(won|winner|prize|reward|gift card|free (?:gift|entry)|claim|cash ?back|refund|bonus|lottery)\b", re.I)),
    ("payment_request", "Request to pay or transfer money", "high", re.compile(
        r"\b(pay(?:ment)?|transfer|send money|fee|fine|debt|outstanding|invoice)\b", re.I)),
    ("impersonation", "Possible impersonation of a bank, service or official", "medium", re.compile(
        r"\b(bank|security team|support team|customer service|tax office|police|courier|delivery|parcel|"
        r"post office|kaspi|halyk|egov)\b", re.I)),
]

# Russian and Kazakh. A word such as "оплата" or "банк" alone says little, so a request ("переведите", "назовите код")
# is told apart from a mention, and a genuine "никому не сообщайте код" is not a request for the code.
_GAP = r"(?:\W+\w+){0,%d}?\W+"  # up to N words between two parts
_MONEY = r"(?:ден\w+|\d[\d ]* ?(?:тыс\w*|тг|тенге|руб\w*|к\b|₸|₽|\$|млн)?|тысяч\w*|миллион\w*|сколько|сумм\w+)"
_ASK = (r"(?:дай(?:те)?|скин(?:ь|ьте|уть)|кинь(?:те)?|займи(?:те)?|одолжи(?:те)?|занять|пришли(?:те)?|вышли(?:те)?|"
        r"переведи(?:те)?|перевести|перечисли(?:те)?|перекинь(?:те)?|отправь(?:те)?|подготовьте|передать|внесите)")
_CODE = r"(?:код\w*|парол\w+|пин-?код\w*|цифр\w*|cvv|смс|sms|сообщени\w+)"
_TELL = (r"(?:назов\w+|сообщи(?:те)?|скажи(?:те)?|продикту\w+|перешли(?:те)?|пришли(?:те)?|отправь(?:те)?|введи(?:те)?|"
         r"напиши(?:те)?|укажи(?:те)?|передай(?:те)?|подтверди(?:те)?|заполни(?:те)?)")


def _any(*parts: str) -> re.Pattern[str]:
    return re.compile(r"\b(?:" + "|".join(parts) + r")\b", re.I)


_CYRILLIC_RULES: list[tuple[str, str, str, re.Pattern[str]]] = [
    ("urgency", "Urgency or threat", "medium", _any(
        r"срочно", r"немедленно", r"(?:за|раз)?блокир\w*", r"через \d+ ?(?:час\w*|минут\w*) (?:будет|заблок\w*)",
        r"в течение \d+ ?(?:час\w*|минут\w*)", r"последн\w+ (?:шанс|предупреждение)", r"прекраща\w+ действие", r"под угрозой",
        r"шұғыл", r"дереу", r"тез арада", r"тез", r"бұғатта\w*")),
    ("sensitive_info", "Request for a code, password or card data", "high", _any(
        rf"(?<!не ){_TELL}{_GAP % 4}(?<!не ){_CODE}", rf"(?:код\w*|парол\w+|цифр\w*|смс|sms){_GAP % 4}{_TELL}",
        rf"(?<!не ){_TELL}{_GAP % 3}(?:данны\w+|номер|реквизит\w*)?\W*карт\w+", r"(?:данные|номер) (?:вашей )?карты",
        r"отправил\w* вам код", r"подтвердите (?:личность|данные|аккаунт)",
        r"растау код\w*", r"құпия ?сөз\w*", r"карта нөмір\w*",
        r"(?:код\w*|санды|сандарды)(?:\W+\w+){0,2}?\W+(?:айт|жібер|жаз)\w*")),
    ("reward_or_prize", "Prize, refund or reward", "medium", _any(
        r"выигр\w*", r"приз(?:а|у|ы|ов)?", r"победил\w*", r"розыгрыш\w*", r"компенсаци\w*",
        r"(?:положена|начислена|одобрена)(?:\W+\w+)? выплата",
        r"ұтып ал\w*", r"ұтыс\w*", r"сыйлық\w*")),
    ("payment_request", "Request to pay or transfer money", "medium", _any(
        rf"(?<!не ){_ASK}{_GAP % 4}{_MONEY}", rf"ден(?:ег|ьги){_GAP % 3}{_ASK}", r"нуж(?:ны|но) (?:срочно )?(?:деньги|\d[\d ]*)",
        r"оплатите", r"оплатить за меня", r"(?:оплатите|внесите|возьму) (?:комисси\w*|предоплат\w*)", r"предоплат\w+",
        r"переведите", r"перечислите", r"снять все деньги", r"штраф\w*", r"задолженност\w*",
        r"аударыңыз\w*", r"аударшы", r"төлеңіз\w*", r"айыппұл\w*", r"салып жібер\w*", r"ақша керек")),
    ("impersonation", "Possible impersonation of a bank, service or official", "medium", _any(
        r"это (?:полиция|банк|прокуратура)", r"служб\w+ (?:безопасности|поддержки)", r"специалист\w* \w*банка?",
        r"сотрудник\w* (?:банка|полиции)", r"следовател\w+", r"банк\w*", r"kaspi", r"каспи", r"kaz ?post", r"казпочт\w*",
        r"нацбанк\w*", r"полици\w*", r"курьер\w*", r"посылк\w*", r"отправлени\w+", r"выплата от государства", r"оператор\w*",
        r"қауіпсіздік қызмет\w*", r"сәлемдеме\w*")),
    ("card_number", "Card number for a transfer", "medium", _any(
        r"карт\w*(?:\W+[^\W\d]+){0,2}\W+\d(?:[ -]?\d){8,18}", r"\d{4}([ -]?)\d{4}\1\d{4}\1\d{4}", r"на карту \w+")),
    ("easy_income", "Promise of easy or guaranteed income", "high", _any(
        rf"(?:доход|заработ\w*|зарабатыва\w*|прибыл\w*|получа\w+|выплат\w*|платим){_GAP % 4}\d[\d ]*\W{{0,2}}(?:\w+\W+)?"
        r"(?:в|за|каждый|ежедневно|еженедельно|на)\W+(?:день|недел\w+|месяц|час\w*|руки|\d+)",
        r"гарантированн\w+ (?:доход|прибыль|заработок)", r"(?:опыт не нужен|без опыта)(?=.{0,80}(?:лс|личк|личн))",
        r"(?:вложи(?:те)?|инвестируйте)(?:\W+\w+){0,8}?\W+(?:забер\w+|получ\w+|доход\w*)", r"риска нет", r"без риска",
        r"ставь(?:те)? лайки", r"кепілді табыс", r"(?:күніне|айына|аптасына)(?:\W+\w+){1,6}?\W+табыс")),
    ("official_pretext", "Typical pretext: safe account, loan or criminal case", "high", _any(
        r"(?:безопасн|резервн|защищ[её]нн)\w+ сч[её]т\w*", r"(?:оформ\w+|заявк\w+)(?:\W+\w+){0,3}?\W+кредит\w*",
        r"уголовн\w+ дел\w+", r"сбережения под угрозой", r"использованы мошенниками", r"(?:завели|заводи\w+) дело",
        r"қауіпсіз шот\w*", r"атыңызға несие")),
    ("secrecy", "Asks to keep it secret or not to hang up", "medium", _any(
        r"никому не (?:говори\w*|рассказыва\w+)", r"не кладите трубку", r"никому не сообщайте о\w*", r"ешкімге айтпа\w*")),
    ("remote_access", "Asks to install a remote access app", "high", _any(
        r"any ?desk", r"team ?viewer", r"rust ?desk", r"установите (?:приложение|программу)")),
    ("blackmail", "Threat or blackmail", "high", _any(
        r"(?:иначе|а то|или) (?:отправлю|разошлю|опубликую|покажу|выложу)(?:\W+\w+){0,3}",
        r"у меня есть (?:твои|ваши) (?:фото|видео|переписк\w+)")),
]

# "Mum, it is me" from an unknown number: an event or a new number means nothing by itself, only next to a request
# for money, so both parts are required.
_TROUBLE = _any(
    r"попал\w* в (?:аварию|дтп|беду|полицию)", r"сбил\w* (?:человека|женщину|ребенка|ребёнка)", r"у меня беда", r"виновни\w+ дтп",
    r"(?:забрали|задержали)(?:\W+\w+)? (?:в )?полици\w+", r"в (?:отделении|полиции|больнице)", r"нужна операция",
    r"с (?:другого|чужого|нового) (?:номера|телефона)", r"(?:мой новый номер|телефон (?:сломал\w*|разбил\w*|потерял\w*))",
    r"мама,? это я", r"это (?:я,? )?(?:твой|твоя|ваш|ваша) (?:сын|дочь|внук|внучка)", r"лимит на карте",
    r"апатқа түс\w*", r"басқа нөмір\w*", r"жаңа нөмір\w*", r"телефоным сын\w*")
_MONEY_REQUEST = next(p for t, _, _, p in _CYRILLIC_RULES if t == "payment_request")


def _cyrillic_indicators(text: str) -> list[Indicator]:
    """Matches are searched with Latin lookalikes replaced; the evidence is cut from the original text."""
    plain = restore_cyrillic(text)
    found = [Indicator(kind, title, text[m.start():m.end()], severity)
             for kind, title, severity, pattern in _CYRILLIC_RULES if (m := pattern.search(plain))]
    trouble = _TROUBLE.search(plain)
    if trouble and _MONEY_REQUEST.search(plain):
        found.insert(0, Indicator("relative_in_trouble", "Someone close asks for money from an unusual number or in trouble",
                                  text[trouble.start():trouble.end()], "high"))
    return found


def detect_indicators(text: str) -> list[Indicator]:
    """Return the indicators found in ``text`` (original, not normalised)."""
    found: list[Indicator] = []
    url = URL_RE.search(text)
    if url:
        # In Russian and Kazakh messages of shops and services a link alone is ordinary, so it weighs less there.
        found.append(Indicator("suspicious_url", "Contains a link", url.group(0), "high" if is_mostly_latin(text) else "medium"))
    if CYRILLIC_RE.search(text):
        found += _cyrillic_indicators(text)
    for rtype, title, severity, pattern in _RULES:
        m = pattern.search(text)
        if m and all(i.type != rtype for i in found):
            found.append(Indicator(rtype, title, m.group(0), severity))
    phone = PHONE_RE.search(text)
    if phone and not EMAIL_RE.search(phone.group(0)) and all(phone.group(0).strip() not in i.evidence for i in found):
        found.append(Indicator("contact_number", "Asks to call or text a number", phone.group(0).strip(), "low"))
    return found
