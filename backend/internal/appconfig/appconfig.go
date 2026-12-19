package appconfig

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
)

// Links holds public external and documentation links for the app.
type Links struct {
	GitHub string `json:"github"`
	X      string `json:"x"`
	Docs   string `json:"docs"`
}

// Legal holds legal and company metadata.
type Legal struct {
	CompanyName string `json:"companyName"`
	TermsURL    string `json:"termsUrl"`
	PrivacyURL  string `json:"privacyUrl"`
}

// Config mirrors the root app.config.json file shared with the frontend.
type Config struct {
	Name         string `json:"name"`
	ShortName    string `json:"shortName"`
	Tagline      string `json:"tagline"`
	Description  string `json:"description"`
	Version      string `json:"version"`
	URL          string `json:"url"`
	APIURL       string `json:"apiUrl"`
	Locale       string `json:"locale"`
	Currency     string `json:"currency"`
	SupportEmail string `json:"supportEmail"`
	Links        Links  `json:"links"`
	Legal        Legal  `json:"legal"`
}

// Load reads app.config.json from APP_CONFIG_PATH or the default relative path.
func Load() (Config, error) {
	candidates := []string{}
	if envPath := os.Getenv("APP_CONFIG_PATH"); envPath != "" {
		candidates = append(candidates, envPath)
	}
	candidates = append(
		candidates,
		filepath.Join("..", "app.config.json"),
		"app.config.json",
	)

	var (
		data     []byte
		readErr  error
		usedPath string
	)
	for _, p := range candidates {
		b, err := os.ReadFile(p)
		if err == nil {
			data = b
			usedPath = p
			break
		}
		readErr = err
	}

	if data == nil {
		return Config{}, fmt.Errorf("failed to read app.config.json (tried %v): %w", candidates, readErr)
	}

	var cfg Config
	if err := json.Unmarshal(data, &cfg); err != nil {
		return Config{}, fmt.Errorf("failed to parse %s: %w", usedPath, err)
	}

	return cfg, nil
}
