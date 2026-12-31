-- Keep room IDs, capacity, claim rows and timestamps intact. Old rooms draw in 1,000 VND steps.
ALTER TABLE rooms ADD COLUMN min_vnd INTEGER NOT NULL DEFAULT 1
  CHECK (typeof(min_vnd) = 'integer' AND min_vnd BETWEEN 1 AND 9999999999999);
ALTER TABLE rooms ADD COLUMN max_vnd INTEGER NOT NULL DEFAULT 1
  CHECK (typeof(max_vnd) = 'integer' AND max_vnd BETWEEN min_vnd AND 9999999999999);
ALTER TABLE rooms ADD COLUMN step_vnd INTEGER NOT NULL DEFAULT 1
  CHECK (typeof(step_vnd) = 'integer' AND step_vnd BETWEEN 1 AND 9999999999999
    AND (max_vnd - min_vnd) % step_vnd = 0);

UPDATE rooms SET min_vnd = min_k * 1000, max_vnd = max_k * 1000, step_vnd = 1000;
ALTER TABLE rooms DROP COLUMN max_k;
ALTER TABLE rooms DROP COLUMN min_k;
