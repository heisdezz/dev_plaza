package paystack

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha512"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

const defaultBaseURL = "https://api.paystack.co"

// Client talks to Paystack's REST API for Dev Plaza's own platform fees
// (subscriptions, boosts, and verification fees — never buyer-seller sales).
type Client struct {
	secretKey  string
	baseURL    string
	httpClient *http.Client
}

// New creates a Paystack client. Returns nil if secretKey is empty so callers
// can gracefully fall back to dev-mode checkout.
func New(secretKey string) *Client {
	secretKey = strings.TrimSpace(secretKey)
	if secretKey == "" {
		return nil
	}
	return &Client{
		secretKey: secretKey,
		baseURL:   defaultBaseURL,
		httpClient: &http.Client{
			Timeout: 20 * time.Second,
		},
	}
}

// InitRequest holds parameters for initializing a Paystack checkout transaction.
// AmountNGN is converted to kobo (x100) before sending to Paystack.
type InitRequest struct {
	Email       string         `json:"email"`
	AmountNGN   int            `json:"-"`
	Reference   string         `json:"reference"`
	CallbackURL string         `json:"callback_url,omitempty"`
	Metadata    map[string]any `json:"metadata,omitempty"`
}

type InitResponse struct {
	AuthorizationURL string `json:"authorization_url"`
	AccessCode       string `json:"access_code"`
	Reference        string `json:"reference"`
}

type VerifyResponse struct {
	Status    string         `json:"status"` // "success", "failed", "abandoned"
	Reference string         `json:"reference"`
	Amount    int            `json:"amount"` // kobo
	Currency  string         `json:"currency"`
	Metadata  map[string]any `json:"metadata"`
}

type apiEnvelope[T any] struct {
	Status  bool   `json:"status"`
	Message string `json:"message"`
	Data    T      `json:"data"`
}

func (c *Client) Initialize(ctx context.Context, req InitRequest) (InitResponse, error) {
	payload := map[string]any{
		"email":     req.Email,
		"amount":    req.AmountNGN * 100, // NGN -> kobo
		"currency":  "NGN",
		"reference": req.Reference,
	}
	if req.CallbackURL != "" {
		payload["callback_url"] = req.CallbackURL
	}
	if len(req.Metadata) > 0 {
		payload["metadata"] = req.Metadata
	}

	body, err := json.Marshal(payload)
	if err != nil {
		return InitResponse{}, err
	}

	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, c.baseURL+"/transaction/initialize", bytes.NewReader(body))
	if err != nil {
		return InitResponse{}, err
	}
	httpReq.Header.Set("Authorization", "Bearer "+c.secretKey)
	httpReq.Header.Set("Content-Type", "application/json")

	res, err := c.httpClient.Do(httpReq)
	if err != nil {
		return InitResponse{}, err
	}
	defer res.Body.Close()

	raw, err := io.ReadAll(res.Body)
	if err != nil {
		return InitResponse{}, err
	}

	var env apiEnvelope[InitResponse]
	if err := json.Unmarshal(raw, &env); err != nil {
		return InitResponse{}, fmt.Errorf("paystack initialize parse error (HTTP %d): %w", res.StatusCode, err)
	}
	if res.StatusCode >= 400 || !env.Status {
		return InitResponse{}, fmt.Errorf("paystack initialize error: %s", env.Message)
	}
	return env.Data, nil
}

func (c *Client) Verify(ctx context.Context, reference string) (VerifyResponse, error) {
	httpReq, err := http.NewRequestWithContext(ctx, http.MethodGet, c.baseURL+"/transaction/verify/"+reference, nil)
	if err != nil {
		return VerifyResponse{}, err
	}
	httpReq.Header.Set("Authorization", "Bearer "+c.secretKey)

	res, err := c.httpClient.Do(httpReq)
	if err != nil {
		return VerifyResponse{}, err
	}
	defer res.Body.Close()

	raw, err := io.ReadAll(res.Body)
	if err != nil {
		return VerifyResponse{}, err
	}

	var env apiEnvelope[VerifyResponse]
	if err := json.Unmarshal(raw, &env); err != nil {
		return VerifyResponse{}, fmt.Errorf("paystack verify parse error (HTTP %d): %w", res.StatusCode, err)
	}
	if res.StatusCode >= 400 || !env.Status {
		return VerifyResponse{}, fmt.Errorf("paystack verify error: %s", env.Message)
	}
	return env.Data, nil
}

// VerifySignature validates Paystack's x-paystack-signature HMAC-SHA512 header.
func (c *Client) VerifySignature(body []byte, signature string) bool {
	if c == nil || signature == "" {
		return false
	}
	mac := hmac.New(sha512.New, []byte(c.secretKey))
	mac.Write(body)
	expected := hex.EncodeToString(mac.Sum(nil))
	return hmac.Equal([]byte(strings.ToLower(expected)), []byte(strings.ToLower(strings.TrimSpace(signature))))
}
