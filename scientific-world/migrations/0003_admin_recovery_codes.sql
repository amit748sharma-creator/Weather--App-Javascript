-- One-time recovery codes so an admin who forgets their password can set a new one
-- from the login page. Only SHA-256 hashes of the codes are stored (codes carry 60+ bits
-- of randomness, so a slow hash is not needed). Each code works once.
CREATE TABLE admin_recovery_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  used_at TEXT
);
CREATE INDEX idx_recovery_admin ON admin_recovery_codes(admin_id);
