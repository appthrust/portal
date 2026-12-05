package announcements

import (
	"context"
	"fmt"
	"sync"
	"testing"
	"time"

	"github.com/appthrust/appserver-go/appserver/identity"
	"github.com/appthrust/appserver-go/appserver/pgstore"
	"github.com/appthrust/appserver-go/appserver/pgstore/testutil"
	"github.com/stretchr/testify/require"
)

func storedRecentKeys(t *testing.T, database *Store, subject string) []string {
	t.Helper()
	keys := []string{}
	require.NoError(t, database.do(t.Context(), false, func(tx *pgstore.Tx) error {
		rows, err := tx.SQL.QueryContext(t.Context(), `SELECT key FROM portal_recent WHERE subject=$1 ORDER BY opened_at DESC, key ASC`, subject)
		if err != nil {
			return err
		}
		defer rows.Close()
		for rows.Next() {
			var key string
			if err := rows.Scan(&key); err != nil {
				return err
			}
			keys = append(keys, key)
		}
		return rows.Err()
	}))
	return keys
}

func TestRecentStoreOrderingRetentionAndReadback(t *testing.T) {
	database, dsn := testutil.Database(t, Open)
	f := newFixture()
	f.handler = New(database, func(_ context.Context, _ string) (identity.Identity, string, error) {
		return f.claims, "Bearer verified", nil
	}, f.access, f.names, func() time.Time { return f.now })
	read := func() []string {
		return responseJSON[struct {
			Keys []string `json:"keys"`
		}](t, f.request("GET", "/recent", ""), 200).Keys
	}
	open := func(key string) {
		w := f.request("POST", "/recent", fmt.Sprintf(`{"key":%q}`, key))
		require.Equal(t, 204, w.Code, w.Body.String())
		require.Empty(t, w.Body.String())
		require.Equal(t, "no-store", w.Header().Get("Cache-Control"))
	}
	require.Equal(t, []string{}, read())
	f.claims.Principal.Subject = "other"
	open("app:00")
	open("other-only")
	f.claims.Principal.Subject = "author"
	for i := range 21 {
		f.now = testNow.Add(time.Duration(i) * time.Minute)
		open(fmt.Sprintf("app:%02d", i))
		// Every completed write is visible on the very next GET, even before
		// a home page cache would expire.
		require.Equal(t, fmt.Sprintf("app:%02d", i), read()[0])
	}
	wantKept := []string{}
	for i := 20; i >= 1; i-- {
		wantKept = append(wantKept, fmt.Sprintf("app:%02d", i))
	}
	require.Equal(t, wantKept[:8], read())
	require.Equal(t, wantKept, storedRecentKeys(t, database, "author"))
	f.now = testNow.Add(time.Hour)
	open("app:03")
	open("app:03")
	wantRecent := []string{"app:03", "app:20", "app:19", "app:18", "app:17", "app:16", "app:15", "app:14"}
	require.Equal(t, wantRecent, read())
	require.Len(t, storedRecentKeys(t, database, "author"), 20)
	require.NoError(t, database.do(t.Context(), false, func(tx *pgstore.Tx) error {
		var openedAt time.Time
		if err := tx.SQL.QueryRowContext(t.Context(), `SELECT opened_at FROM portal_recent WHERE subject=$1 AND key=$2`, "author", "app:03").Scan(&openedAt); err != nil {
			return err
		}
		require.True(t, f.now.Equal(openedAt), "the injected clock must set the open timestamp")
		return nil
	}))
	f.claims.Principal.Subject = "other"
	require.Equal(t, []string{"app:00", "other-only"}, read())
	// The migration is repeatable, and history survives opening a new store.
	reopened, err := Open(t.Context(), dsn)
	require.NoError(t, err)
	t.Cleanup(func() { require.NoError(t, reopened.Close()) })
	persisted, err := reopened.Recent(t.Context(), "author")
	require.NoError(t, err)
	require.Equal(t, wantRecent, persisted)
}

func TestRecentStoreConcurrentRetention(t *testing.T) {
	database, _ := testutil.Database(t, Open)
	var writers sync.WaitGroup
	failures := make(chan error, 24)
	for i := range 24 {
		writers.Go(func() {
			failures <- database.OpenRecent(t.Context(), "viewer", fmt.Sprintf("app:%02d", i), testNow.Add(time.Duration(i)*time.Minute))
		})
	}
	writers.Wait()
	close(failures)
	for err := range failures {
		require.NoError(t, err)
	}
	wantKept := []string{}
	for i := 23; i >= 4; i-- {
		wantKept = append(wantKept, fmt.Sprintf("app:%02d", i))
	}
	require.Equal(t, wantKept, storedRecentKeys(t, database, "viewer"))
	keys, err := database.Recent(t.Context(), "viewer")
	require.NoError(t, err)
	require.Equal(t, wantKept[:8], keys)
}
