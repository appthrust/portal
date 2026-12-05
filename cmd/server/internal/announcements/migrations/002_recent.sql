CREATE TABLE portal_recent (
    subject text NOT NULL,
    key text COLLATE "C" NOT NULL CHECK (char_length(key) BETWEEN 1 AND 256 AND key !~ '[^A-Za-z0-9._:/-]'),
    opened_at timestamptz NOT NULL,
    PRIMARY KEY (subject, key)
);

CREATE INDEX portal_recent_order ON portal_recent (subject, opened_at DESC, key ASC);
