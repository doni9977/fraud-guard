package policy

import "testing"

func TestClassifyUsesThresholdsInclusively(t *testing.T) {
	th := Thresholds{Suspicious: 0.3, Fraudulent: 0.7}
	for p, want := range map[float64]string{0: Safe, 0.2999: Safe, 0.3: Suspicious, 0.6999: Suspicious, 0.7: Fraudulent, 1: Fraudulent} {
		if got := Classify(p, th); got != want {
			t.Errorf("Classify(%v) = %s, want %s", p, got, want)
		}
	}
}

func TestWarningAndRiskFollowTheClass(t *testing.T) {
	if !WarningFor(Fraudulent).Show || WarningFor(Suspicious).Show || WarningFor(Safe).Show {
		t.Error("only Fraudulent results carry a warning")
	}
	if RiskLevel(Fraudulent) != "high" || RiskLevel(Suspicious) != "medium" || RiskLevel(Safe) != "low" {
		t.Error("unexpected risk level")
	}
}

func TestConfidenceUsesTheScaleOfTheInterface(t *testing.T) {
	th := Thresholds{Suspicious: 0.19, Fraudulent: 0.29}
	for p, want := range map[float64]float64{0: 0.99, 0.095: 0.85, 0.19: 0.3, 0.24: 0.5, 0.29: 0.7, 1: 0.99} {
		if got := Confidence(p, th); got != want {
			t.Errorf("Confidence(%v) = %v, want %v", p, got, want)
		}
	}
	last := -1.0
	for i := range 1001 {
		score := RiskScore(float64(i)/1000, th)
		if score < last || score > 1 {
			t.Fatalf("score is not monotonic at %d: %v after %v", i, score, last)
		}
		last = score
	}
	if RiskScore(1, Thresholds{Suspicious: 1, Fraudulent: 1}) != 1 {
		t.Error("equal thresholds must not divide by zero")
	}
}
