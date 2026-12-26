from fraudguard_ml.demo_model import VERSION, build


def test_demo_model_is_labelled_and_covers_the_three_classes():
    m = build()
    assert m.version == VERSION and m.metrics == {}
    # the example messages of the web interface (src/frontend/src/mocks/fixtures.ts)
    texts = {
        "safe": "Hi! The meeting is moved to 3 pm tomorrow in room 204. See you there.",
        "suspicious": "Urgent: please call your bank support team today about a recent payment.",
        "fraudulent": "Your account will be blocked today. Confirm your verification code at http://suspicious-link.example",
    }
    p = dict(zip(texts, m.p_fraud(list(texts.values()))))
    assert p["safe"] < p["suspicious"] < p["fraudulent"]
    assert m.classify(p["safe"]) == "safe" and m.classify(p["fraudulent"]) == "fraudulent"
