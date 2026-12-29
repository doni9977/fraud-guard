"""Russian text: features of the Russian model and the everyday messages added to its training data.

The spam of D4 comes from public Telegram chats and its ordinary messages from a chat about Linux. A model trained on
D4 alone learns the source instead of the fraud: "Привет" scored 0.79, because only spam there starts with a greeting.
Greetings are therefore removed, and ordinary sentences (D5) and typical service messages are added as "not fraud".
"""
from __future__ import annotations

import random
import re

from .normalize import normalize

_GREETING = re.compile(
    r"\b(?:всем )?(?:привет(?:ик|ствую|ствуем|ы)?|здравствуй(?:те)?|добр(?:ый|ое|ого|рой) (?:день|вечер|утро|времени суток|дня)|"
    r"салют|хай|дорогие друзья|коллеги)\b(?: всем)?")
# D4 calls every unwanted message "spam". Only promises of income, investments or paid work from strangers meet the
# fraud definition (code F3 of docs/dataset-plan.md); other spam is left out, not called "not fraud".
_INCOME = re.compile(
    r"доход|зараб|работ|прибыл|выплат|занятост|крипт|инвест|трейд|доллар|долл|\$|₽|💵|💸|usd|руб|оплат|ден[ье]г|сотруднич|партн|"
    r"удал[её]н|зел[её]ны|<num> ?(?:р|к)?\b.{0,20}в (?:день|недел|месяц|час)")
FUNCTION_WORDS = frozenset(
    "а без бы был была были было в вам вас ваш все всем всё вы где да для до его ее если есть еще ещё же за и из или им их к как "
    "ко когда кто ли мне мы на над нам нас наш не нет ни но ну о об он она они от по под при с со так там то тоже только тут ты у "
    "уже что чтобы это этот я от".split())


def normalize_ru(text: str) -> str:
    """Normalised text without greetings."""
    s = _GREETING.sub(" ", normalize(text))
    return re.sub(r"\s+", " ", s).strip(" ,.!")


def promises_income(text: str) -> bool:
    return bool(_INCOME.search(normalize(text)))


# Service messages of banks, shops and clinics are missing from every open Russian source we found. These templates are
# written by hand, used for TRAINING only and never counted in a reported metric.
_TEMPLATES = (
    "{org}: покупка {sum} {cur}, {shop}. Остаток {sum} {cur}", "{org}. Списание {sum} {cur}. Доступно {sum} {cur}",
    "Перевод {sum} {cur} от {name} получен. Баланс {sum} {cur}", "Вы перевели {sum} {cur} клиенту {name}",
    "Пополнение карты на {sum} {cur}. {org}", "Аванс {sum} {cur} зачислен на карту", "Код для входа: {code}. {org}",
    "{code} - ваш код. Не передавайте его другим людям", "Платеж {sum} {cur} за коммунальные услуги принят",
    "Абонентская плата {sum} {cur} списана. Спасибо, что вы с нами", "Напоминание: платеж по кредиту {sum} {cur} до {day} числа",
    "Заказ {code} собран и ждет вас в {shop} до {day} числа", "Заказ {code} передан в доставку, привезем завтра после {hour}",
    "Ваш столик забронирован на {hour}:00, {name}", "{name}, вы записаны на прием {day} числа в {hour}:00",
    "Анализы готовы, результаты в личном кабинете", "Поезд отправляется в {hour}:40, вагон {day}, место {hour}",
    "Показания счетчика приняты, к оплате {sum} {cur}", "В {shop} скидки до {day}% на осеннюю коллекцию",
    "Дарим {sum} бонусов на день рождения, {shop}", "Зарплата в этом месяце придет {day} числа", "Ищем повара в кафе, график 2/2, "
    "оклад {sum} {cur}, адрес: Сатпаева {day}", "{name}, собрание в {hour}:00, захвати отчет за месяц",
    "Кинул тебе {sum} за продукты, глянь", "Займу у тебя зарядку на час?", "Верну долг в пятницу, как обещал", "Хорошо, до завтра",
    "Ты где? Я уже у входа", "Как дела? Давно не виделись", "Спасибо, всё получил", "С днем рождения, {name}! Счастья и здоровья",
    "Пиши, как доедешь", "Буду через {day} минут", "Сколько стоит билет? Кажется, {sum} {cur}",
)
_VALUES = {
    "org": ("Kaspi", "Halyk", "Сбербанк", "Forte", "Jusan", "Beeline", "Altel", "Т-Банк", "Freedom"),
    "shop": ("Small", "Glovo", "Пятерочка", "Technodom", "Sulpak", "аптека", "Wildberries", "Ozon", "АЗС"),
    "name": ("Асель", "Данияр", "Ольга", "Иван", "Марат", "Елена", "Тимур", "Аружан"), "cur": ("тг", "₸", "руб", "KZT", "р."),
}


def service_messages(n: int, seed: int = 42) -> list[str]:
    rng = random.Random(seed)
    out = []
    for _ in range(n):
        values = {k: rng.choice(v) for k, v in _VALUES.items()}
        out.append(rng.choice(_TEMPLATES).format(
            sum=f"{rng.randint(1, 900)} {rng.randint(0, 999):03d}" if rng.random() < .6 else rng.randint(100, 90_000),
            code=rng.randint(1000, 999_999), day=rng.randint(2, 28), hour=rng.randint(8, 21), **values))
    return out
