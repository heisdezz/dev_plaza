package sms

import (
	"context"
	"fmt"
	"log/slog"
	"os"
)

// Sender delivers a short text message to a phone number.
type Sender interface {
	Send(ctx context.Context, to, message string) error
}

// ConsoleSender logs messages to the application logger instead of sending
// them. Used in development when no SMS provider is configured.
type ConsoleSender struct {
	Logger *slog.Logger
}

func (s ConsoleSender) Send(_ context.Context, to, message string) error {
	if s.Logger == nil {
		s.Logger = slog.Default()
	}
	s.Logger.Info("SMS (dev console)", "to", to, "message", message)
	return nil
}

// FromEnv selects the SMS sender from the environment.
// SMS_PROVIDER is unset by default, in which case messages are logged to the
// console. Configure a real provider (e.g. Termii, Twilio) before production.
func FromEnv(logger *slog.Logger) (Sender, error) {
	provider := os.Getenv("SMS_PROVIDER")
	switch provider {
	case "", "console":
		return ConsoleSender{Logger: logger}, nil
	default:
		return nil, fmt.Errorf("unsupported SMS_PROVIDER %q (use \"console\" or configure a provider)", provider)
	}
}
