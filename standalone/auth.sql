CREATE TABLE IF NOT EXISTS accounts (
 role TEXT NOT NULL CHECK((role='owner' AND id='owner') OR (role='teacher' AND id!='owner')),
 id TEXT NOT NULL PRIMARY KEY, name TEXT NOT NULL, digest TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS sessions (
 digest TEXT PRIMARY KEY, credential TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expire ON sessions(expires);
