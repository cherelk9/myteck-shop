-- Allow each account member to dismiss shared store notifications without deleting them for others.
CREATE TABLE IF NOT EXISTS notification_dismissals (
  notification_id TEXT NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  dismissed_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (notification_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_notification_dismissals_user
  ON notification_dismissals(user_id, dismissed_at);
