package store

import (
	"context"
	"errors"
	"os"
	"strings"
	"sync"
	"testing"

	"github.com/doni9977/fraud-guard/src/backend/internal/mlclient"
	"github.com/doni9977/fraud-guard/src/backend/internal/policy"
)

// These tests need an empty PostgreSQL database: TEST_DATABASE_URL=postgres://... go test ./internal/store
func open(t *testing.T) *Store {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	ctx := context.Background()
	s, err := Open(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(s.Close)
	for range 2 { // the second run must change nothing
		if err := s.Migrate(ctx); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := s.SaveModel(ctx, mlclient.Model{Version: "m1", Algorithm: "a",
		Thresholds: policy.Thresholds{Suspicious: 0.3, Fraudulent: 0.7}}); err != nil {
		t.Fatal(err)
	}
	return s
}

func newSession(t *testing.T, s *Store) string {
	t.Helper()
	var id string
	if err := s.pool.QueryRow(context.Background(), `SELECT gen_random_uuid()::text`).Scan(&id); err != nil {
		t.Fatal(err)
	}
	return id
}

func sample() Analysis {
	return Analysis{Source: "web", ModelVersion: "m1", PFraud: 0.9123, Classification: "fraudulent",
		Indicators:  []mlclient.Indicator{{Type: "urgency", Title: "Urgency", Evidence: "срочно", Severity: "medium"}},
		TopTerms:    []mlclient.Term{{Term: "account", Weight: 0.4}},
		MessageHash: strings.Repeat("a", 64), Preview: "Қауіп…", LanguageSupported: true, ProcessingTimeMS: 5}
}

func TestThresholdsOfAKnownVersionDoNotChange(t *testing.T) {
	s := open(t)
	got, err := s.SaveModel(context.Background(), mlclient.Model{Version: "m1", Algorithm: "a",
		TestMetrics: []byte(`{"f1":1}`), Thresholds: policy.Thresholds{Suspicious: 0.1, Fraudulent: 0.2}})
	if err != nil || got.Suspicious != 0.3 || got.Fraudulent != 0.7 {
		t.Fatalf("%+v %v", got, err)
	}
}

func TestSessionHistoryFeedbackAndDeletion(t *testing.T) {
	s, ctx := open(t), context.Background()
	mine, other := Owner{SessionID: newSession(t, s)}, Owner{SessionID: newSession(t, s)}
	var last Analysis
	for range 3 {
		a := sample()
		a.SessionID = &mine.SessionID
		saved, dup, err := s.SaveAnalysis(ctx, a)
		if err != nil || dup || saved.ID == "" || saved.CreatedAt.IsZero() {
			t.Fatalf("%+v %v %v", saved, dup, err)
		}
		last = saved
	}
	items, total, err := s.ListAnalyses(ctx, mine, Filter{}, 2, 0)
	if err != nil || total != 3 || len(items) != 2 || items[0].ID != last.ID {
		t.Fatalf("total=%d items=%d err=%v", total, len(items), err)
	}
	if a := items[0]; a.PFraud != 0.9123 || a.Indicators[0].Evidence != "срочно" || a.TopTerms[0].Weight != 0.4 || a.Preview != "Қауіп…" ||
		a.Thresholds != (policy.Thresholds{Suspicious: 0.3, Fraudulent: 0.7}) {
		t.Errorf("record changed in the database: %+v", a)
	}
	if _, total, _ := s.ListAnalyses(ctx, other, Filter{}, 10, 0); total != 0 {
		t.Error("another session sees the history")
	}
	if _, total, _ := s.ListAnalyses(ctx, Owner{}, Filter{}, 10, 0); total != 0 {
		t.Error("an empty owner sees records")
	}
	comment := "ok"
	for _, label := range []string{"safe", "suspicious"} {
		if err := s.SaveFeedback(ctx, mine, last.ID, label, &comment); err != nil {
			t.Fatal(err)
		}
	}
	if err := s.SaveFeedback(ctx, other, last.ID, "safe", nil); !errors.Is(err, ErrNotFound) {
		t.Errorf("another session reports: %v", err)
	}
	var label string
	if err := s.pool.QueryRow(ctx, `SELECT correct_label FROM feedback WHERE analysis_id = $1`, last.ID).Scan(&label); err != nil || label != "suspicious" {
		t.Errorf("label=%q err=%v", label, err)
	}
	if n, err := s.DeleteAnalyses(ctx, mine); err != nil || n != 3 {
		t.Errorf("deleted %d, %v", n, err)
	}
}

func TestHistoryFilters(t *testing.T) {
	s, ctx := open(t), context.Background()
	phone, _, err := s.CreateConnection(ctx, nil, "sms", "phone")
	if err != nil {
		t.Fatal(err)
	}
	owner := Owner{SessionID: newSession(t, s), ConnectionID: phone.ID}
	var middle Analysis
	for i, m := range []struct{ preview, classification string }{
		{"Ваша ПОСЫЛКА задержана", "fraudulent"},
		{"Қауіпсіз хабарлама 100%", "safe"},
		{"посылка в пункте выдачи", "safe"},
	} {
		a := sample()
		a.Preview, a.Classification, a.SessionID = m.preview, m.classification, &owner.SessionID
		if i == 0 {
			id := newSession(t, s)
			a.Source, a.SessionID, a.ConnectionID, a.ExternalID = "sms", nil, &phone.ID, &id
		}
		saved, _, err := s.SaveAnalysis(ctx, a)
		if err != nil {
			t.Fatal(err)
		}
		if i == 1 {
			middle = saved
		}
	}
	for _, tc := range []struct {
		name string
		f    Filter
		want int
	}{
		{"everything", Filter{}, 3},
		{"class", Filter{Classification: "safe"}, 2},
		{"source", Filter{Source: "sms"}, 1},
		{"Russian in another case", Filter{Text: "Посылка"}, 2},
		{"Kazakh in another case", Filter{Text: "қАУІПСІЗ"}, 1},
		{"a percent sign is not a wildcard", Filter{Text: "%"}, 1},
		{"several conditions", Filter{Text: "посылка", Classification: "safe", Source: "web"}, 1},
		{"from includes the moment", Filter{From: &middle.CreatedAt}, 2},
		{"to excludes the moment", Filter{To: &middle.CreatedAt}, 1},
	} {
		items, total, err := s.ListAnalyses(ctx, owner, tc.f, 1, 0)
		if err != nil || total != tc.want || len(items) != 1 {
			t.Errorf("%s: total=%d items=%d err=%v, want %d", tc.name, total, len(items), err, tc.want)
		}
	}
}

func TestConcurrentDeliveriesCreateOneAnalysis(t *testing.T) {
	s, ctx := open(t), context.Background()
	phone1, key, err := s.CreateConnection(ctx, nil, "sms", "phone 1")
	if err != nil {
		t.Fatal(err)
	}
	phone2, _, err := s.CreateConnection(ctx, nil, "sms", "phone 2")
	if err != nil {
		t.Fatal(err)
	}
	deliver := func(conn string) (Analysis, bool) {
		a, id := sample(), "sms-1"
		a.Source, a.ConnectionID, a.ExternalID = "sms", &conn, &id
		saved, dup, err := s.SaveAnalysis(ctx, a)
		if err != nil {
			t.Error(err)
		}
		return saved, dup
	}
	var wg sync.WaitGroup
	var mu sync.Mutex
	ids, created := map[string]bool{}, 0
	for range 10 {
		wg.Go(func() {
			a, dup := deliver(phone1.ID)
			mu.Lock()
			defer mu.Unlock()
			ids[a.ID] = true
			if !dup {
				created++
			}
		})
	}
	wg.Wait()
	if len(ids) != 1 || created != 1 {
		t.Errorf("%d records, %d created", len(ids), created)
	}
	if a, dup := deliver(phone2.ID); dup || ids[a.ID] {
		t.Error("the same identifier from another phone must be a new message")
	}

	if c, err := s.Authenticate(ctx, key); err != nil || c.ID != phone1.ID {
		t.Errorf("%+v %v", c, err)
	}
	if err := s.RevokeConnection(ctx, phone1.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Authenticate(ctx, key); !errors.Is(err, ErrNotFound) {
		t.Errorf("revoked key works: %v", err)
	}
}
