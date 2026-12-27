from fraudguard_ml.indicators import detect_indicators


def test_indicators_are_traceable_to_the_text():
    text = "URGENT: your account is blocked, send the verification code to http://bank-check.xyz"
    found = detect_indicators(text)
    types = {i.type for i in found}
    assert {"suspicious_url", "urgency", "sensitive_info"} <= types
    for i in found:
        assert i.evidence in text  # FR-3: every indicator points to a fragment of the input


def test_benign_message_has_no_indicators():
    assert detect_indicators("See you at the library at five") == []


def test_email_address_is_not_reported_as_a_link():
    assert "suspicious_url" not in {i.type for i in detect_indicators("My address is anna@gmail.com")}


def test_russian_and_kazakh_rules():
    ru = detect_indicators("Ваша карта заблокирована, назовите код из смс и оплатите штраф")
    assert {"urgency", "sensitive_info", "payment_request"} <= {i.type for i in ru}
    kk = detect_indicators("Шотыңыз бұғатталды, растау кодын жіберіңіз")
    assert {"urgency", "sensitive_info"} <= {i.type for i in kk}


def test_long_adversarial_input_is_processed_quickly():
    import time
    from fraudguard_ml.normalize import normalize
    for text in ("a." * 5000, "a-" * 5000, "1 " * 5000, "a" * 10_000, "a@" * 5000, "1-" * 4999 + "x"):
        start = time.perf_counter()
        detect_indicators(text), normalize(text)
        assert time.perf_counter() - start < 1.0, text[:10]
