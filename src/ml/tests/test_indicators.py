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
