-- Commerce experience: order confirmation, branded invoices, delivery sharing,
-- store-scoped notifications and messaging, and M-Store assistant conversations.
ALTER TABLE orders ADD COLUMN customer_lat REAL;
ALTER TABLE orders ADD COLUMN customer_lng REAL;
ALTER TABLE orders ADD COLUMN customer_location_shared_at TEXT;
ALTER TABLE orders ADD COLUMN delivery_lat REAL;
ALTER TABLE orders ADD COLUMN delivery_lng REAL;
ALTER TABLE orders ADD COLUMN delivery_location_updated_at TEXT;
ALTER TABLE orders ADD COLUMN delivery_note TEXT;
ALTER TABLE orders ADD COLUMN confirmed_at TEXT;
ALTER TABLE orders ADD COLUMN invoice_id TEXT;

ALTER TABLE product_images ADD COLUMN source_url TEXT;
ALTER TABLE product_images ADD COLUMN mime_type TEXT;
ALTER TABLE product_images ADD COLUMN byte_size INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS store_branding (
  store_id TEXT PRIMARY KEY REFERENCES stores(id) ON DELETE CASCADE,
  legal_name TEXT,
  display_name TEXT,
  logo_key TEXT,
  logo_url TEXT,
  primary_color TEXT NOT NULL DEFAULT '#182018',
  accent_color TEXT NOT NULL DEFAULT '#c8f169',
  address TEXT,
  city TEXT,
  country TEXT NOT NULL DEFAULT 'Cameroon',
  phone TEXT,
  email TEXT,
  tax_number TEXT,
  invoice_prefix TEXT NOT NULL DEFAULT 'FACT',
  invoice_footer TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  invoice_number TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'issued' CHECK (status IN ('issued','void')),
  currency TEXT NOT NULL DEFAULT 'XAF',
  subtotal_minor INTEGER NOT NULL,
  shipping_minor INTEGER NOT NULL DEFAULT 0,
  discount_minor INTEGER NOT NULL DEFAULT 0,
  total_minor INTEGER NOT NULL,
  customer_snapshot_json TEXT NOT NULL,
  store_snapshot_json TEXT NOT NULL,
  lines_snapshot_json TEXT NOT NULL,
  issued_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_invoices_store ON invoices(store_id, issued_at DESC);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  store_id TEXT REFERENCES stores(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  data_json TEXT,
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (store_id IS NOT NULL OR user_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_store ON notifications(store_id, created_at DESC);

CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  customer_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  subject TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  last_message_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_conversations_store ON conversations(store_id,last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversations_customer ON conversations(customer_user_id,last_message_at DESC);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  sender_kind TEXT NOT NULL CHECK (sender_kind IN ('customer','seller','bot','system')),
  body TEXT NOT NULL,
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id,created_at);

CREATE TABLE IF NOT EXISTS bot_sessions (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  session_key TEXT NOT NULL,
  context_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(store_id,session_key)
);

CREATE TABLE IF NOT EXISTS delivery_location_events (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  accuracy_m REAL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_delivery_events_order ON delivery_location_events(order_id,created_at DESC);

INSERT OR IGNORE INTO categories(id,name,slug,description,sort_order) VALUES
('cat-food','Alimentation','alimentation','Produits alimentaires et boissons.',1),
('cat-fashion','Vêtements & mode','vetements-mode','Vêtements, chaussures et accessoires.',2),
('cat-documents','Documents','documents','Documents numériques, livres et fichiers.',3),
('cat-electronics','Électronique','electronique','Téléphones, informatique et accessoires.',4),
('cat-appliances','Électroménager','electromenager','Appareils et équipements domestiques.',5),
('cat-beauty','Beauté & santé','beaute-sante','Beauté, soins et bien-être.',6),
('cat-home','Maison & décoration','maison-decoration','Maison, meubles et décoration.',7),
('cat-services','Services','services','Prestations et services professionnels.',8),
('cat-other','Autres','autres','Autres catégories.',99);
