package main

import (
	"log"
	"net/http"
	"os"
	"strings"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/plugins/migratecmd"

	"dev_plaza/backend/internal/api"
	"dev_plaza/backend/internal/appconfig"
	"dev_plaza/backend/internal/seed"
	"dev_plaza/backend/internal/sms"
	_ "dev_plaza/backend/migrations"
)

func main() {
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

	// Enable automigration when running via `go run`.
	isGoRun := strings.HasPrefix(os.Args[0], os.TempDir())
	migratecmd.MustRegister(app, app.RootCmd, migratecmd.Config{
		Automigrate: isGoRun,
	})

	// Automated listing checks, entitlement enforcement, and expiry rules.
	api.RegisterListingHooks(app)

	app.OnServe().BindFunc(func(se *core.ServeEvent) error {
		// Seed PocketBase app metadata from app.config.json if still at defaults.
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
		if changed {
			if err := app.Save(settings); err != nil {
				app.Logger().Warn("failed to sync app metadata from app.config.json", "error", err)
			}
		}

		// Expose shared public app details from app.config.json.
		se.Router.GET("/api/app-info", func(e *core.RequestEvent) error {
			return e.JSON(http.StatusOK, cfg)
		})

		// Phone OTP verification (Tier 0).
		api.RegisterPhoneRoutes(se, app, smsSender, otpDevMode())

		// MVP Phase 1 domain routes.
		api.RegisterListingRoutes(se, app)
		api.RegisterBillingRoutes(se, app)
		api.RegisterMessagingRoutes(se, app)
		api.RegisterVerificationRoutes(se, app)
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
