package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"strconv"
	"strings"

	"github.com/joho/godotenv"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/plugins/migratecmd"

	"dev_plaza/backend/internal/api"
	"dev_plaza/backend/internal/appconfig"
	"dev_plaza/backend/internal/brevo"
	"dev_plaza/backend/internal/paystack"
	"dev_plaza/backend/internal/seed"
	"dev_plaza/backend/internal/sms"
	_ "dev_plaza/backend/migrations"
)

func main() {
	// Load root .env (or backend/.env) without failing if absent.
	_ = godotenv.Load("../.env", ".env")

	cfg, err := appconfig.Load()
	if err != nil {
		log.Fatalf("config error: %v", err)
	}

	app := pocketbase.New()

	logger := app.Logger()
	smsSender, err := sms.FromEnv(logger)
	if err != nil {
		log.Fatalf("sms config error: %v", err)
	}

	psClient := paystack.New(os.Getenv("PAYSTACK_SECRET_KEY"))
	if psClient != nil {
		logger.Info("paystack integration enabled")
	}

	brevoClient := brevo.New(os.Getenv("BREVO_API_KEY"))
	if brevoClient != nil {
		logger.Info("brevo api mailer enabled")
		app.OnMailerSend().BindFunc(func(e *core.MailerEvent) error {
			if e.Message.From.Address == "" || e.Message.From.Address == "support@example.com" {
				if addr := strings.TrimSpace(os.Getenv("SMTP_SENDER_ADDRESS")); addr != "" {
					e.Message.From.Address = addr
				} else {
					e.Message.From.Address = cfg.SupportEmail
				}
			}
			if e.Message.From.Name == "" || e.Message.From.Name == "Support" {
				if name := strings.TrimSpace(os.Getenv("SMTP_SENDER_NAME")); name != "" {
					e.Message.From.Name = name
				} else {
					e.Message.From.Name = cfg.Name
				}
			}
			return brevoClient.Send(context.Background(), e.Message)
		})
	}

	// Enable automigration when running via `go run`.
	isGoRun := strings.HasPrefix(os.Args[0], os.TempDir())
	migratecmd.MustRegister(app, app.RootCmd, migratecmd.Config{
		Automigrate: isGoRun,
	})

	// Automated listing checks, entitlement enforcement, expiry rules, and field-level security.
	api.RegisterListingHooks(app)
	api.RegisterSecurityHooks(app)

	app.OnServe().BindFunc(func(se *core.ServeEvent) error {
		// Seed PocketBase app metadata and SMTP config from app.config.json / env.
		settings := app.Settings()
		changed := false
		if settings.Meta.AppName == "" || settings.Meta.AppName == "Acme" {
			settings.Meta.AppName = cfg.Name
			changed = true
		}
		if settings.Meta.AppURL == "" || settings.Meta.AppURL == "http://127.0.0.1:8090" {
			if cfg.URL != "" {
				settings.Meta.AppURL = cfg.URL
				changed = true
			}
		}
		if syncSMTPSettings(settings, cfg) {
			changed = true
			logger.Info("smtp configured from environment", "host", settings.SMTP.Host, "port", settings.SMTP.Port)
		}
		if changed {
			if err := app.Save(settings); err != nil {
				app.Logger().Warn("failed to sync settings", "error", err)
			}
		}

		// Expose shared public app details from app.config.json.
		se.Router.GET("/api/app-info", func(e *core.RequestEvent) error {
			return e.JSON(http.StatusOK, cfg)
		})

		// Phone OTP verification (Tier 0).
		api.RegisterPhoneRoutes(se, app, smsSender, otpDevMode())

		// MVP Phase 1 domain routes.
		api.RegisterListingRoutes(se, app, psClient, cfg.URL)
		api.RegisterBillingRoutes(se, app, psClient, cfg.URL)
		api.RegisterMessagingRoutes(se, app)
		api.RegisterVerificationRoutes(se, app, psClient, cfg.URL)
		api.RegisterAdminRoutes(se, app)

		// Idempotent dev seed data (only populates when listings table is empty).
		if os.Getenv("DISABLE_SEED") != "true" {
			if err := seed.Run(app); err != nil {
				app.Logger().Warn("seed failed", "error", err)
			}
		}

		// Serve static files from ./pb_public (if present).
		se.Router.GET("/{path...}", apis.Static(os.DirFS("./pb_public"), false))

		app.Logger().Info("starting server", "app", cfg.Name, "version", cfg.Version)
		return se.Next()
	})

	if err := app.Start(); err != nil {
		log.Fatal(err)
	}
}

func syncSMTPSettings(settings *core.Settings, cfg appconfig.Config) bool {
	host := strings.TrimSpace(os.Getenv("SMTP_HOST"))
	user := strings.TrimSpace(os.Getenv("SMTP_USER"))
	pass := strings.TrimSpace(os.Getenv("SMTP_PASS"))
	if host == "" || user == "" || pass == "" {
		return false
	}

	port := 587
	if rawPort := strings.TrimSpace(os.Getenv("SMTP_PORT")); rawPort != "" {
		if p, err := strconv.Atoi(rawPort); err == nil && p > 0 {
			port = p
		}
	}

	senderName := strings.TrimSpace(os.Getenv("SMTP_SENDER_NAME"))
	if senderName == "" {
		senderName = cfg.Name
	}
	senderAddr := strings.TrimSpace(os.Getenv("SMTP_SENDER_ADDRESS"))
	if senderAddr == "" {
		senderAddr = cfg.SupportEmail
	}

	settings.SMTP.Enabled = true
	settings.SMTP.Host = host
	settings.SMTP.Port = port
	settings.SMTP.Username = user
	settings.SMTP.Password = pass
	settings.SMTP.TLS = port == 465
	settings.Meta.SenderName = senderName
	settings.Meta.SenderAddress = senderAddr
	return true
}

// otpDevMode reports whether OTP codes should be returned to the client for
// development. It defaults to on while the console SMS sender is in use and
// can be forced with OTP_DEV_MODE.
func otpDevMode() bool {
	if value := os.Getenv("OTP_DEV_MODE"); value != "" {
		return value == "true"
	}
	provider := os.Getenv("SMS_PROVIDER")
	return provider == "" || provider == "console"
}
