package mail

import (
	"bufio"
	"context"
	"encoding/base64"
	"fmt"
	"io"
	"mime"
	"net"
	"net/mail"
	"strings"
	"testing"
	"time"
)

// server is a minimal SMTP server that accepts one message.
func server(t *testing.T) (port string, received <-chan string) {
	t.Helper()
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = l.Close() })
	out := make(chan string, 1)
	go func() {
		conn, err := l.Accept()
		if err != nil {
			return
		}
		defer conn.Close()
		var log strings.Builder
		say := func(s string) { _, _ = fmt.Fprint(conn, s+"\r\n") }
		say("220 test")
		for lines := bufio.NewScanner(conn); lines.Scan(); {
			line := lines.Text()
			log.WriteString(line + "\r\n")
			switch {
			case strings.HasPrefix(line, "EHLO"):
				say("250 test")
			case line == "DATA":
				say("354 go on")
				for lines.Scan() && lines.Text() != "." {
					log.WriteString(lines.Text() + "\r\n")
				}
				say("250 ok")
			case line == "QUIT":
				say("221 bye")
				out <- log.String()
				return
			default:
				say("250 ok")
			}
		}
	}()
	_, port, _ = net.SplitHostPort(l.Addr().String())
	return port, out
}

func TestSend(t *testing.T) {
	port, received := server(t)
	body := strings.Repeat("Чтобы задать новый пароль, откройте ссылку. ", 5) + "http://localhost:5173/reset-password#token=ABC\n"
	smtp := SMTP{Host: "127.0.0.1", Port: port, From: "FraudGuard <noreply@example.com>"}
	if err := smtp.Send(context.Background(), "alice@example.com", "Новый пароль", body); err != nil {
		t.Fatal(err)
	}
	var log string
	select {
	case log = <-received:
	case <-time.After(5 * time.Second):
		t.Fatal("no message")
	}
	envelope, data, _ := strings.Cut(log, "DATA\r\n")
	data, _, _ = strings.Cut(data, "QUIT\r\n")
	if !strings.Contains(envelope, "MAIL FROM:<noreply@example.com>") || !strings.Contains(envelope, "RCPT TO:<alice@example.com>") {
		t.Errorf("envelope: %s", envelope)
	}
	m, err := mail.ReadMessage(strings.NewReader(data))
	if err != nil {
		t.Fatal(err)
	}
	if subject, err := new(mime.WordDecoder).DecodeHeader(m.Header.Get("Subject")); err != nil || subject != "Новый пароль" {
		t.Errorf("subject %q %v", subject, err)
	}
	if from, err := mail.ParseAddress(m.Header.Get("From")); err != nil || from.Name != "FraudGuard" {
		t.Errorf("from %v %v", from, err)
	}
	text, err := io.ReadAll(base64.NewDecoder(base64.StdEncoding, m.Body))
	if err != nil || string(text) != body {
		t.Errorf("body %q %v", text, err)
	}
}

func TestSendReportsProblems(t *testing.T) {
	if err := (SMTP{Host: "127.0.0.1", Port: "1", From: "no address"}).Send(context.Background(), "a@b.kz", "s", "b"); err == nil {
		t.Error("a wrong sender is accepted")
	}
	l, err := net.Listen("tcp", "127.0.0.1:0") // accepts connections and never answers
	if err != nil {
		t.Fatal(err)
	}
	defer l.Close()
	_, port, _ := net.SplitHostPort(l.Addr().String())
	ctx, cancel := context.WithTimeout(context.Background(), 200*time.Millisecond)
	defer cancel()
	start := time.Now()
	if err := (SMTP{Host: "127.0.0.1", Port: port, From: "a@b.kz"}).Send(ctx, "a@b.kz", "s", "b"); err == nil || time.Since(start) > 5*time.Second {
		t.Errorf("a silent server blocks the sender: %v", err)
	}
}
