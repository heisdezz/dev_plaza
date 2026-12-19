package api

import (
	"context"
	"crypto/rand"
	"fmt"
	"math/big"
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/pocketbase/pocketbase/core"
	"golang.org/x/crypto/bcrypt"

	"dev_plaza/backend/internal/sms"
)

const (
	otpTTL            = 10 * time.Minute
	otpMaxAttempts    = 5
	otpResendCooldown = 60 * time.Second
	otpMaxPerHour     = 5
)

var phonePattern = regexp.MustCompile(`^\+?[0-9]{7,15}$`)

type phoneRequestPayload struct {
	Phone string `json:"phone" form:"phone"`
}

type phoneVerifyPayload struct {
	OtpID string `json:"otpId" form:"otpId"`
	Code  string `json:"code" form:"code"`
}

// RegisterPhoneRoutes adds the custom phone OTP endpoints used for Tier 0
// (Basic) phone verification. When devMode is true the generated code is
// returned in the response so development environments without an SMS
// provider can still complete verification.
func RegisterPhoneRoutes(se *core.ServeEvent, app core.App, sender sms.Sender, devMode bool) {
	se.Router.POST("/api/dev-plaza/phone/request-otp", func(e *core.RequestEvent) error {
		var payload phoneRequestPayload
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}

		phone := normalizePhone(payload.Phone)
		if !phonePattern.MatchString(phone) {
			return e.BadRequestError("Enter a valid phone number.", nil)
		}

		// Simple rate limiting: cooldown between sends and an hourly cap.
		recent, err := app.FindRecordsByFilter(
			"phone_otps",
			"phone = {:phone}",
			"-created",
			otpMaxPerHour,
			0,
			map[string]any{"phone": phone},
		)
		if err != nil {
			return e.InternalServerError("Failed to check recent codes.", err)
		}
		now := time.Now()
		if len(recent) > 0 && now.Sub(recent[0].GetDateTime("created").Time()) < otpResendCooldown {
			return e.TooManyRequestsError("Please wait before requesting another code.", nil)
		}
		hourAgo := now.Add(-time.Hour)
		recentCount := 0
		for _, rec := range recent {
			if rec.GetDateTime("created").Time().After(hourAgo) {
				recentCount++
			}
		}
		if recentCount >= otpMaxPerHour {
			return e.TooManyRequestsError("Too many codes requested. Try again later.", nil)
		}

		code, err := generateOTP()
		if err != nil {
			return e.InternalServerError("Failed to generate code.", err)
		}
		hash, err := bcrypt.GenerateFromPassword([]byte(code), bcrypt.DefaultCost)
		if err != nil {
			return e.InternalServerError("Failed to secure code.", err)
		}

		collection, err := app.FindCollectionByNameOrId("phone_otps")
		if err != nil {
			return e.InternalServerError("Phone verification is unavailable.", err)
		}

		record := core.NewRecord(collection)
		record.Set("phone", phone)
		record.Set("codeHash", string(hash))
		record.Set("expiresAt", now.Add(otpTTL))
		if err := app.Save(record); err != nil {
			return e.InternalServerError("Failed to store code.", err)
		}

		message := fmt.Sprintf(
			"Your %s verification code is %s. It expires in %d minutes. Never share this code.",
			app.Settings().Meta.AppName,
			code,
			int(otpTTL.Minutes()),
		)
		if err := sender.Send(context.Background(), phone, message); err != nil {
			_ = app.Delete(record)
			return e.InternalServerError("Failed to send code.", err)
		}

		return e.JSON(http.StatusOK, map[string]any{
			"otpId":      record.Id,
			"phone":      maskPhone(phone),
			"expiresIn":  int(otpTTL.Seconds()),
			"resendWait": int(otpResendCooldown.Seconds()),
			"devCode":    devCode(devMode, code),
		})
	})

	se.Router.POST("/api/dev-plaza/phone/verify-otp", func(e *core.RequestEvent) error {
		var payload phoneVerifyPayload
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}
		if payload.OtpID == "" || payload.Code == "" {
			return e.BadRequestError("Code is required.", nil)
		}

		record, err := app.FindRecordById("phone_otps", payload.OtpID)
		if err != nil {
			return e.BadRequestError("Invalid or expired code.", nil)
		}
		if record.GetBool("verified") {
			return e.BadRequestError("This code has already been used.", nil)
		}
		if record.GetInt("attempts") >= otpMaxAttempts {
			return e.BadRequestError("Too many attempts. Request a new code.", nil)
		}
		if time.Now().After(record.GetDateTime("expiresAt").Time()) {
			return e.BadRequestError("This code has expired. Request a new one.", nil)
		}

		if bcrypt.CompareHashAndPassword([]byte(record.GetString("codeHash")), []byte(payload.Code)) != nil {
			record.Set("attempts", record.GetInt("attempts")+1)
			if err := app.Save(record); err != nil {
				return e.InternalServerError("Failed to record attempt.", err)
			}
			return e.BadRequestError("Incorrect code.", nil)
		}

		record.Set("verified", true)

		phone := record.GetString("phone")
		linked := false
		if e.Auth != nil {
			e.Auth.Set("phone", phone)
			e.Auth.Set("phoneVerified", true)
			if err := app.Save(e.Auth); err != nil {
				return e.InternalServerError("Failed to update account.", err)
			}
			record.Set("user", e.Auth.Id)
			linked = true
		}

		if err := app.Save(record); err != nil {
			return e.InternalServerError("Failed to finalize verification.", err)
		}

		return e.JSON(http.StatusOK, map[string]any{
			"verified":      true,
			"phone":         maskPhone(phone),
			"phoneVerified": linked,
		})
	})
}

func normalizePhone(phone string) string {
	replacer := strings.NewReplacer(" ", "", "-", "", "(", "", ")", "", ".", "")
	return replacer.Replace(strings.TrimSpace(phone))
}

func maskPhone(phone string) string {
	if len(phone) <= 6 {
		return strings.Repeat("*", len(phone))
	}
	return phone[:len(phone)-6] + strings.Repeat("*", 4) + phone[len(phone)-2:]
}

func generateOTP() (string, error) {
	n, err := rand.Int(rand.Reader, big.NewInt(1_000_000))
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%06d", n.Int64()), nil
}

// devCode returns the OTP in development mode and an empty string otherwise,
// so the code is never exposed when a real SMS provider is configured.
func devCode(devMode bool, code string) string {
	if !devMode {
		return ""
	}
	return code
}
