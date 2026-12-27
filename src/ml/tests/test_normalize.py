import pytest

from fraudguard_ml.normalize import normalize


def test_replaces_links_emails_phones_and_numbers():
    out = normalize("Visit http://evil.example/a, mail me@x.com or call +7 701 123 45 67, code 1234")
    assert "<url>" in out and "<email>" in out and "<phone>" in out and "<num>" in out
    assert "evil" not in out and "1234" not in out


def test_homoglyphs_and_zero_width_are_removed():
    # Cyrillic "а" and "о" inside a Latin word, plus a zero-width space
    assert normalize("Ver\u200bify y\u043eur \u0430ccount") == "verify your account"


def test_cyrillic_text_is_not_transliterated():
    assert normalize("Срочно переведите деньги") == "срочно переведите деньги"


def test_rejects_non_string():
    with pytest.raises(TypeError):
        normalize(None)


def test_links_in_any_zone_are_replaced_but_missing_spaces_are_not():
    for link in ("usps.parcel-fee.us/track", "bit.ly/3xYz", "dhl-help.cc", "http://x.travel", "www.a.example"):
        assert normalize(f"see {link} now") == "see <url> now", link
    for text in ("see you.thanks", "ok.to be honest", "at 5.30 pm"):
        assert "<url>" not in normalize(text), text


def test_email_domain_is_not_a_link():
    assert normalize("write to anna@gmail.com") == "write to <email>"
