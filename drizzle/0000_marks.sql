CREATE TABLE marks (
  uid TEXT PRIMARY KEY,
  pupil INTEGER NOT NULL,
  page INTEGER NOT NULL,
  owner TEXT NOT NULL,
  author TEXT NOT NULL,
  payload TEXT NOT NULL,
  grouping TEXT NOT NULL,
  removed INTEGER NOT NULL DEFAULT 0,
  revision INTEGER NOT NULL UNIQUE
);
--> statement-breakpoint
CREATE INDEX marks_updates ON marks(pupil, revision);
--> statement-breakpoint
CREATE INDEX marks_group ON marks(pupil, page, grouping, removed);
