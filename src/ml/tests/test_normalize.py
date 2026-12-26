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
