CREATE TABLE IF NOT EXISTS accounts (
 role TEXT PRIMARY KEY CHECK(role IN ('owner','teacher')),
 id TEXT NOT NULL UNIQUE, name TEXT NOT NULL, digest TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS sessions (
 digest TEXT PRIMARY KEY, credential TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expire ON sessions(expires);
