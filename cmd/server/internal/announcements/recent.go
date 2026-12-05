package announcements

import (
	"context"
	"net/http"
	"regexp"
	"time"

	"github.com/appthrust/appserver-go/appserver/pgstore"
)

var recentKey = regexp.MustCompile(`^[A-Za-z0-9._:/-]{1,256}$`)

func (a *api) recent(s *request) (any, int, error) {
	keys, err := a.store.Recent(s.r.Context(), s.author.Subject)
	return struct {
		Keys []string `json:"keys"`
	}{keys}, http.StatusOK, err
}

func (a *api) openRecent(s *request) (any, int, error) {
	var body struct {
		Key string `json:"key"`
	}
	if err := decode(s, &body); err != nil {
		return nil, 0, err
	}
	if !recentKey.MatchString(body.Key) {
		return nil, 0, invalid("key must be 1-256 characters matching [A-Za-z0-9._:/-]")
	}
	return nil, http.StatusNoContent, a.store.OpenRecent(s.r.Context(), s.author.Subject, body.Key, s.now)
}

func (s *Store) Recent(ctx context.Context, subject string) ([]string, error) {
	keys := make([]string, 0, 8)
	err := s.do(ctx, false, func(tx *pgstore.Tx) error {
		rows, err := tx.SQL.QueryContext(ctx, `SELECT key FROM portal_recent
            WHERE subject=$1 ORDER BY opened_at DESC, key ASC LIMIT 8`, subject)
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
	})
	return keys, err
}

// OpenRecent serializes the upsert and pruning with the other database writers.
func (s *Store) OpenRecent(ctx context.Context, subject, key string, now time.Time) error {
	return s.do(ctx, true, func(tx *pgstore.Tx) error {
		if err := tx.Exec(`INSERT INTO portal_recent (subject, key, opened_at) VALUES ($1,$2,$3)
            ON CONFLICT (subject, key) DO UPDATE SET opened_at=EXCLUDED.opened_at`, subject, key, now.UTC()); err != nil {
			return err
		}
		return tx.Exec(`DELETE FROM portal_recent WHERE subject=$1 AND key IN (
            SELECT key FROM portal_recent WHERE subject=$1
            ORDER BY opened_at DESC, key ASC OFFSET 20)`, subject)
	})
}
