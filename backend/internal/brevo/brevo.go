package brevo

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/pocketbase/pocketbase/tools/mailer"
)

const sendEmailURL = "https://api.brevo.com/v3/smtp/email"

// Client sends transactional emails through Brevo's REST API
// (using an xkeysib-... API key).
type Client struct {
	apiKey     string
	httpClient *http.Client
}

func New(apiKey string) *Client {
	apiKey = strings.TrimSpace(apiKey)
	if apiKey == "" {
		return nil
	}
	return &Client{
		apiKey: apiKey,
		httpClient: &http.Client{
			Timeout: 15 * time.Second,
		},
	}
}

func (c *Client) Send(ctx context.Context, msg *mailer.Message) error {
	to := make([]map[string]string, 0, len(msg.To))
	for _, addr := range msg.To {
		item := map[string]string{"email": addr.Address}
		if addr.Name != "" {
			item["name"] = addr.Name
		}
		to = append(to, item)
	}

	sender := map[string]string{"email": msg.From.Address}
	if msg.From.Name != "" {
		sender["name"] = msg.From.Name
	}

	payload := map[string]any{
		"sender":      sender,
		"to":          to,
		"subject":     msg.Subject,
		"htmlContent": msg.HTML,
	}
	if msg.Text != "" {
		payload["textContent"] = msg.Text
	}

	body, err := json.Marshal(payload)
	if err != nil {
		return err
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, sendEmailURL, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("api-key", c.apiKey)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")

	res, err := c.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()

	if res.StatusCode >= 300 {
		raw, _ := io.ReadAll(res.Body)
		return fmt.Errorf("brevo send error (HTTP %d): %s", res.StatusCode, strings.TrimSpace(string(raw)))
	}
	return nil
}
