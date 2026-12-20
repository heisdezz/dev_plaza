package api

import (
	"encoding/json"
	"math"
	"strconv"
	"strings"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

type auditEntry struct {
	Action     string
	TargetType string
	TargetID   string
	Summary    string
	Reason     string
	Before     map[string]any
	After      map[string]any
}

func logAdminAction(app core.App, e *core.RequestEvent, entry auditEntry) {
	col, err := app.FindCollectionByNameOrId("admin_audit_logs")
	if err != nil {
		app.Logger().Warn("admin_audit_logs collection missing", "error", err)
		return
	}
	rec := core.NewRecord(col)
	if e.Auth != nil {
		if !e.HasSuperuserAuth() {
			rec.Set("actor", e.Auth.Id)
		}
		rec.Set("actorEmail", e.Auth.Email())
	}
	rec.Set("action", entry.Action)
	rec.Set("targetType", entry.TargetType)
	rec.Set("targetId", entry.TargetID)
	rec.Set("summary", entry.Summary)
	rec.Set("reason", entry.Reason)
	if entry.Before != nil {
		rec.Set("before", entry.Before)
	}
	if entry.After != nil {
		rec.Set("after", entry.After)
	}
	if err := app.Save(rec); err != nil {
		app.Logger().Warn("failed to write admin audit log", "action", entry.Action, "error", err)
	}
}

type pageParams struct {
	Page    int
	PerPage int
	Offset  int
	Q       string
	Sort    string
}

func parsePageParams(e *core.RequestEvent, defaultPerPage int, defaultSort string, allowedSorts map[string]bool) pageParams {
	q := e.Request.URL.Query()
	page, err := strconv.Atoi(q.Get("page"))
	if err != nil || page < 1 {
		page = 1
	}
	perPage, err := strconv.Atoi(q.Get("perPage"))
	if err != nil || perPage < 1 {
		perPage = defaultPerPage
	}
	if perPage > 100 {
		perPage = 100
	}
	sort := strings.TrimSpace(q.Get("sort"))
	if sort == "" || (allowedSorts != nil && !allowedSorts[sort]) {
		sort = defaultSort
	}
	return pageParams{
		Page:    page,
		PerPage: perPage,
		Offset:  (page - 1) * perPage,
		Q:       strings.TrimSpace(q.Get("q")),
		Sort:    sort,
	}
}

func paginatedResponse(items []map[string]any, pp pageParams, totalItems int) map[string]any {
	if items == nil {
		items = []map[string]any{}
	}
	totalPages := 0
	if totalItems > 0 {
		totalPages = int(math.Ceil(float64(totalItems) / float64(pp.PerPage)))
	}
	return map[string]any{
		"items":      items,
		"page":       pp.Page,
		"perPage":    pp.PerPage,
		"totalItems": totalItems,
		"totalPages": totalPages,
	}
}

func loadRecordsMap(app core.App, collection string, ids []string) map[string]*core.Record {
	res := make(map[string]*core.Record)
	seen := make(map[string]struct{}, len(ids))
	unique := make([]string, 0, len(ids))
	for _, id := range ids {
		if id == "" {
			continue
		}
		if _, ok := seen[id]; ok {
			continue
		}
		seen[id] = struct{}{}
		unique = append(unique, id)
	}
	if len(unique) == 0 {
		return res
	}
	// Chunk into batches of 100 to stay well within SQLite parameter limits.
	for i := 0; i < len(unique); i += 100 {
		end := i + 100
		if end > len(unique) {
			end = len(unique)
		}
		chunk := unique[i:end]
		parts := make([]string, len(chunk))
		params := dbx.Params{}
		for j, id := range chunk {
			key := "id" + strconv.Itoa(j)
			parts[j] = "id = {:" + key + "}"
			params[key] = id
		}
		records, err := app.FindRecordsByFilter(collection, strings.Join(parts, " || "), "", len(chunk), 0, params)
		if err != nil {
			continue
		}
		for _, r := range records {
			res[r.Id] = r
		}
	}
	return res
}

func parseJSONStringSlice(raw string) []string {
	if raw == "" {
		return []string{}
	}
	var out []string
	if err := json.Unmarshal([]byte(raw), &out); err != nil || out == nil {
		return []string{}
	}
	return out
}

func removeListingBadge(rec *core.Record, badge string) bool {
	badges := parseJSONStringSlice(rec.GetString("badges"))
	next := make([]string, 0, len(badges))
	removed := false
	for _, b := range badges {
		if b == badge {
			removed = true
			continue
		}
		next = append(next, b)
	}
	if removed {
		rec.Set("badges", next)
		if len(next) == 0 {
			rec.Set("badgesVerifiedAt", "")
		}
	}
	return removed
}

func joinAnd(filters []string) string {
	return strings.Join(filters, " && ")
}

func countRecords(app core.App, collection, filter string, params dbx.Params) int {
	if filter == "" {
		n, err := app.CountRecords(collection)
		if err != nil {
			return 0
		}
		return int(n)
	}
	recs, err := app.FindRecordsByFilter(collection, filter, "", 0, 0, params)
	if err != nil {
		return 0
	}
	return len(recs)
}
