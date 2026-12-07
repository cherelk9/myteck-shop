-- Private, short-lived customer ↔ store-owner conversations.
CREATE TABLE IF NOT EXISTS conversation_typing (
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  typing_until TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY(conversation_id,user_id)
);
CREATE INDEX IF NOT EXISTS idx_messages_unread ON messages(conversation_id,sender_kind,read_at);
CREATE INDEX IF NOT EXISTS idx_messages_expiry ON messages(created_at);
CREATE INDEX IF NOT EXISTS idx_conversation_typing_expiry ON conversation_typing(typing_until);
