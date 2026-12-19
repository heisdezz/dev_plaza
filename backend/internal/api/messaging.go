package api

import (
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// RegisterMessagingRoutes registers thread start, message send (with rate
// limit, block checks, and notifications), block/unblock, and mark-all-read
// notification endpoints.
func RegisterMessagingRoutes(se *core.ServeEvent, app core.App) {
	// Start (or reuse) a conversation thread with a seller / developer.
	se.Router.POST("/api/dev-plaza/threads/start", func(e *core.RequestEvent) error {
		var payload struct {
			RecipientID string `json:"recipientId"`
			ListingID   string `json:"listingId"`
			Subject     string `json:"subject"`
			Body        string `json:"body"`
		}
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}
		if payload.RecipientID == "" || payload.RecipientID == e.Auth.Id {
			return e.BadRequestError("Select another developer to message.", nil)
		}
		if strings.TrimSpace(payload.Body) == "" {
			return e.BadRequestError("Write a short message to start the conversation.", nil)
		}
		if _, err := app.FindRecordById("users", payload.RecipientID); err != nil {
			return e.NotFoundError("Recipient not found.", nil)
		}

		// Simple rate limit for new accounts (< 24h old): max 10 messages/hour.
		if time.Since(e.Auth.GetDateTime("created").Time()) < 24*time.Hour {
			hourAgo := time.Now().Add(-time.Hour).Format("2006-01-02 15:04:05.000Z")
			recent, err := app.FindRecordsByFilter(
				"messages",
				"sender = {:sender} && created >= {:since}",
				"",
				15,
				0,
				map[string]any{"sender": e.Auth.Id, "since": hourAgo},
			)
			if err == nil && len(recent) >= 10 {
				return e.TooManyRequestsError("New accounts are limited to 10 messages per hour.", nil)
			}
		}

		// Try to reuse an existing thread for the same listing and pair.
		var thread *core.Record
		filter := "participants.id ?= {:me} && participants.id ?= {:them}"
		params := map[string]any{"me": e.Auth.Id, "them": payload.RecipientID}
		if payload.ListingID != "" {
			filter += " && listing = {:listing}"
			params["listing"] = payload.ListingID
		} else {
			filter += " && listing = ''"
		}
		existing, err := app.FindRecordsByFilter("threads", filter, "-lastMessageAt", 1, 0, params)
		if err == nil && len(existing) > 0 {
			thread = existing[0]
			if blockedBy := thread.GetString("blockedBy"); blockedBy != "" {
				return e.ForbiddenError("This conversation is blocked.", nil)
			}
		} else {
			threadsCol, err := app.FindCollectionByNameOrId("threads")
			if err != nil {
				return e.InternalServerError("Messaging unavailable.", err)
			}
			subject := strings.TrimSpace(payload.Subject)
			if subject == "" && payload.ListingID != "" {
				if listing, err := app.FindRecordById("listings", payload.ListingID); err == nil {
					subject = listing.GetString("title")
				}
			}
			if subject == "" {
				subject = "Direct message"
			}
			thread = core.NewRecord(threadsCol)
			thread.Set("participants", []string{e.Auth.Id, payload.RecipientID})
			if payload.ListingID != "" {
				thread.Set("listing", payload.ListingID)
			}
			thread.Set("subject", subject)
			thread.Set("lastMessageAt", time.Now())
			thread.Set("lastMessagePreview", truncatePreview(payload.Body))
			if err := app.Save(thread); err != nil {
				return e.InternalServerError("Failed to create thread.", err)
			}
		}

		msg, err := appendMessage(app, thread, e.Auth.Id, payload.Body, payload.RecipientID)
		if err != nil {
			return e.InternalServerError("Failed to send message.", err)
		}

		return e.JSON(http.StatusOK, map[string]any{
			"threadId":  thread.Id,
			"messageId": msg.Id,
		})
	}).Bind(apis.RequireAuth("users"))

	// Send a message inside an existing thread.
	se.Router.POST("/api/dev-plaza/threads/{id}/messages", func(e *core.RequestEvent) error {
		threadID := e.Request.PathValue("id")
		var payload struct {
			Body string `json:"body"`
		}
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}
		if strings.TrimSpace(payload.Body) == "" {
			return e.BadRequestError("Message cannot be empty.", nil)
		}
		thread, err := app.FindRecordById("threads", threadID)
		if err != nil {
			return e.NotFoundError("Thread not found.", nil)
		}
		participants := thread.GetStringSlice("participants")
		recipientID := ""
		isParticipant := false
		for _, p := range participants {
			if p == e.Auth.Id {
				isParticipant = true
			} else {
				recipientID = p
			}
		}
		if !isParticipant {
			return e.ForbiddenError("You are not part of this thread.", nil)
		}
		if thread.GetString("blockedBy") != "" {
			return e.ForbiddenError("This conversation has been blocked.", nil)
		}

		msg, err := appendMessage(app, thread, e.Auth.Id, payload.Body, recipientID)
		if err != nil {
			return e.InternalServerError("Failed to send message.", err)
		}
		return e.JSON(http.StatusOK, map[string]any{"messageId": msg.Id})
	}).Bind(apis.RequireAuth("users"))

	// Block or unblock a thread.
	se.Router.POST("/api/dev-plaza/threads/{id}/block", func(e *core.RequestEvent) error {
		threadID := e.Request.PathValue("id")
		var payload struct {
			Block bool `json:"block"`
		}
		_ = e.BindBody(&payload)
		thread, err := app.FindRecordById("threads", threadID)
		if err != nil {
			return e.NotFoundError("Thread not found.", nil)
		}
		participants := thread.GetStringSlice("participants")
		isParticipant := false
		for _, p := range participants {
			if p == e.Auth.Id {
				isParticipant = true
			}
		}
		if !isParticipant {
			return e.ForbiddenError("You are not part of this thread.", nil)
		}
		if payload.Block {
			thread.Set("blockedBy", e.Auth.Id)
		} else if thread.GetString("blockedBy") == e.Auth.Id {
			thread.Set("blockedBy", "")
		} else {
			return e.ForbiddenError("Only the user who blocked this thread can unblock it.", nil)
		}
		if err := app.Save(thread); err != nil {
			return e.InternalServerError("Failed to update thread.", err)
		}
		return e.JSON(http.StatusOK, map[string]any{"blockedBy": thread.GetString("blockedBy")})
	}).Bind(apis.RequireAuth("users"))

	// Mark all notifications read for current user.
	se.Router.POST("/api/dev-plaza/notifications/read-all", func(e *core.RequestEvent) error {
		items, err := app.FindRecordsByFilter(
			"notifications",
			"user = {:user} && read = false",
			"",
			200,
			0,
			map[string]any{"user": e.Auth.Id},
		)
		if err != nil {
			return e.InternalServerError("Failed to load notifications.", err)
		}
		for _, n := range items {
			n.Set("read", true)
			_ = app.Save(n)
		}
		return e.JSON(http.StatusOK, map[string]any{"updated": len(items)})
	}).Bind(apis.RequireAuth("users"))
}

func appendMessage(app core.App, thread *core.Record, senderID, body, recipientID string) (*core.Record, error) {
	col, err := app.FindCollectionByNameOrId("messages")
	if err != nil {
		return nil, err
	}
	body = strings.TrimSpace(body)
	msg := core.NewRecord(col)
	msg.Set("thread", thread.Id)
	msg.Set("sender", senderID)
	msg.Set("body", body)
	msg.Set("readBy", []string{senderID})
	if err := app.Save(msg); err != nil {
		return nil, err
	}

	thread.Set("lastMessageAt", time.Now())
	thread.Set("lastMessagePreview", truncatePreview(body))
	_ = app.Save(thread)

	if recipientID != "" {
		createNotification(
			app,
			recipientID,
			"message",
			"New message",
			fmt.Sprintf("%s: %s", thread.GetString("subject"), truncatePreview(body)),
			"/dashboard/messages?thread="+thread.Id,
		)
	}
	return msg, nil
}

func createNotification(app core.App, userID, nType, title, body, link string) {
	col, err := app.FindCollectionByNameOrId("notifications")
	if err != nil {
		return
	}
	n := core.NewRecord(col)
	n.Set("user", userID)
	n.Set("type", nType)
	n.Set("title", title)
	n.Set("body", truncatePreview(body))
	n.Set("link", link)
	n.Set("read", false)
	_ = app.Save(n)
}

func truncatePreview(s string) string {
	s = strings.TrimSpace(strings.ReplaceAll(s, "\n", " "))
	if len(s) > 160 {
		return s[:157] + "..."
	}
	return s
}
