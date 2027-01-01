-- Existing rooms remain available without a time limit.
ALTER TABLE rooms ADD COLUMN opens_at INTEGER
  CHECK (opens_at IS NULL OR (typeof(opens_at) = 'integer' AND opens_at > 0));
ALTER TABLE rooms ADD COLUMN closes_at INTEGER
  CHECK (closes_at IS NULL OR (typeof(closes_at) = 'integer' AND closes_at > 0
    AND (opens_at IS NULL OR closes_at > opens_at)));
