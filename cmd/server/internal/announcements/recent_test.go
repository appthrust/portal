package announcements

import (
	"context"
	"encoding/json"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/appthrust/appserver-go/appserver/platformclient"
	"github.com/stretchr/testify/require"
)

func (f *fakeStore) Recent(_ context.Context, subject string) ([]string, error) {
	keys := f.recentKeys[subject]
	return append([]string{}, keys...), f.err
}

func (f *fakeStore) OpenRecent(_ context.Context, subject, key string, _ time.Time) error {
	if f.err != nil {
		return f.err
	}
	keys := slices.DeleteFunc(f.recentKeys[subject], func(existing string) bool { return existing == key })
	f.recentKeys[subject] = append([]string{key}, keys...)
	return nil
}

func TestMeActions(t *testing.T) {
	for _, tc := range []struct {
		name   string
		access platformclient.ProjectAccess
		want   []string
	}{
		{"custom role actions", platformclient.ProjectAccess{Role: "custom", Actions: []string{"project.read", "project.application.write"}}, []string{"project.read", "project.application.write"}},
		{"no role-derived actions", platformclient.ProjectAccess{Role: "Admin"}, []string{}},
		{"non-member", platformclient.ProjectAccess{NotMember: true, Actions: []string{"project.manage"}}, []string{}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			f := newFixture()
			f.access.access = tc.access
			body := responseJSON[struct {
				Actions []string `json:"actions"`
			}](t, f.request("GET", "/me", ""), 200)
			require.Equal(t, tc.want, body.Actions)
		})
	}
}

func TestRecentKeyValidation(t *testing.T) {
	for _, tc := range []struct {
		name string
		key  string
		ok   bool
	}{
		{"one character", "a", true},
		{"all allowed characters", "AZaz09._:/-", true},
		{"installation", "installation:app-id", true},
		{"provider", "provider:builder-console/team/app", true},
		{"maximum length", strings.Repeat("a", 256), true},
		{"empty", "", false},
		{"too long", strings.Repeat("a", 257), false},
		{"leading space", " app", false},
		{"interior space", "app key", false},
		{"newline", "app\n", false},
		{"unicode", "アプリ", false},
		{"query", "app?x", false},
		{"fragment", "app#x", false},
		{"percent", "app%20x", false},
		{"backslash", `app\key`, false},
		{"control", "app\x00", false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			f := newFixture()
			body, err := json.Marshal(map[string]string{"key": tc.key})
			require.NoError(t, err)
			w := f.request("POST", "/recent", string(body))
			if tc.ok {
				require.Equal(t, 204, w.Code, w.Body.String())
				require.Empty(t, w.Body.String())
				require.Equal(t, "no-store", w.Header().Get("Cache-Control"))
				require.Equal(t, []string{tc.key}, f.store.recentKeys["author"])
			} else {
				assertFailure(t, w, 400, "invalid")
				require.Empty(t, f.store.recentKeys)
			}
		})
	}
}

func TestRecentJSONValidation(t *testing.T) {
	f := newFixture()
	for _, body := range []string{"", "null", "[]", `{}`, `{"key":null}`, `{"key":3}`, `{"key":"app","subject":"other"}`, `{"key":"app"} {}`, `{"key":`, `{"key":"app"}` + strings.Repeat(" ", 64<<10)} {
		assertFailure(t, f.request("POST", "/recent", body), 400, "invalid")
	}
	r := httptest.NewRequest("POST", "/api/portal/v1/recent", strings.NewReader(`{"key":"app"}`))
	r.Header.Set("Authorization", "Bearer input")
	r.Header.Set("Content-Type", "text/plain")
	w := httptest.NewRecorder()
	f.handler.ServeHTTP(w, r)
	assertFailure(t, w, 400, "invalid")
	require.Empty(t, f.store.recentKeys)
}

func TestRecentImmediateReadAndIdentity(t *testing.T) {
	f := newFixture()
	f.access.access = platformclient.ProjectAccess{NotMember: true}
	require.JSONEq(t, `{"keys":[]}`, f.request("GET", "/recent", "").Body.String())
	require.Equal(t, 204, f.request("POST", "/recent", `{"key":"installation:first"}`).Code)
	first := f.request("GET", "/recent", "")
	responseJSON[map[string][]string](t, first, 200)
	require.JSONEq(t, `{"keys":["installation:first"]}`, first.Body.String())
	require.Equal(t, 204, f.request("POST", "/recent", `{"key":"provider:second"}`).Code)
	require.JSONEq(t, `{"keys":["provider:second","installation:first"]}`, f.request("GET", "/recent", "").Body.String())
	f.claims.Principal.Subject = "other"
	require.JSONEq(t, `{"keys":[]}`, f.request("GET", "/recent", "").Body.String())
	require.Equal(t, 204, f.request("POST", "/recent", `{"key":"other-app"}`).Code)
	f.claims.Principal.Subject = "author"
	require.JSONEq(t, `{"keys":["provider:second","installation:first"]}`, f.request("GET", "/recent", "").Body.String())
}

func TestRecentRejectsUnauthenticatedAndAccessKeys(t *testing.T) {
	f := newFixture()
	for _, method := range []string{"GET", "POST"} {
		r := httptest.NewRequest(method, "/api/portal/v1/recent", strings.NewReader(`{"key":"app"}`))
		w := httptest.NewRecorder()
		f.handler.ServeHTTP(w, r)
		assertFailure(t, w, 401, "unauthenticated")
		f.claims.Principal.Kind = "key"
		assertFailure(t, f.request(method, "/recent", `{"key":"app"}`), 403, "forbidden")
	}
	require.Empty(t, f.store.recentKeys)
}
