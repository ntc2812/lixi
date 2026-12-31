CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  min_k INTEGER NOT NULL CHECK(min_k >= 10),
  max_k INTEGER NOT NULL CHECK(max_k BETWEEN min_k AND 500),
  capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 10000),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE UNIQUE INDEX IF NOT EXISTS room_codes ON rooms(substr(id,1,8));

CREATE TABLE IF NOT EXISTS claims (
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  account_key TEXT NOT NULL,
  money INTEGER NOT NULL,
  claimed_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (room_id, account_key)
) WITHOUT ROWID;
