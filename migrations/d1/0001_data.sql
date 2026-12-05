-- Data database: elek-<env>-data, bound as DATA_DB by the API and admin API Workers.
-- Holds the product tables of every user. Each user-owned row carries user_id,
-- or the equivalent owner column (created_by, participants, ...).
-- Applied with: wrangler d1 execute elek-<env>-data --remote --file migrations/d1/0001_data.sql
-- Every statement is IF NOT EXISTS: this file creates a database, it never alters
-- an existing one. Conventions: migrations/d1/README.md.

CREATE TABLE IF NOT EXISTS users (
  id                    TEXT PRIMARY KEY,
  is_active             INTEGER NOT NULL DEFAULT 1,
  state                 TEXT,
  name                  TEXT NOT NULL DEFAULT '',
  birthdate             INTEGER,
  categories            TEXT NOT NULL DEFAULT '[]',
  labels                TEXT NOT NULL DEFAULT '[]',
  likes                 INTEGER NOT NULL DEFAULT 0,
  dislikes              INTEGER NOT NULL DEFAULT 0,
  comments              INTEGER NOT NULL DEFAULT 0,
  chats                 TEXT NOT NULL DEFAULT '[]',
  created_at            INTEGER NOT NULL,
  updated_at            INTEGER NOT NULL,
  profile_image         TEXT NOT NULL DEFAULT '',
  is_profile_image_safe INTEGER NOT NULL DEFAULT 0,
  chat_threshold        INTEGER NOT NULL DEFAULT 0,
  notify_on_publish     INTEGER NOT NULL DEFAULT 0,
  notify_on_follow      INTEGER NOT NULL DEFAULT 0,
  notify_on_reply       INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_users_created_at ON users (created_at);
CREATE INDEX IF NOT EXISTS idx_users_active ON users (is_active);

CREATE TABLE IF NOT EXISTS identities (
  id         TEXT PRIMARY KEY,
  provider   TEXT NOT NULL,
  identity   TEXT NOT NULL,
  user_id    TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  password   TEXT NOT NULL DEFAULT '',
  data       TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_identities_provider_identity ON identities (provider, identity);
CREATE INDEX IF NOT EXISTS idx_identities_user ON identities (user_id);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  user_agent TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens (user_id);

CREATE TABLE IF NOT EXISTS categories (
  id         TEXT PRIMARY KEY,
  label      TEXT NOT NULL,
  questions  INTEGER NOT NULL DEFAULT 0,
  votes      INTEGER NOT NULL DEFAULT 0,
  skips      INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL DEFAULT '',
  updated_by TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  is_active  INTEGER NOT NULL DEFAULT 1
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_categories_label ON categories (label);
CREATE INDEX IF NOT EXISTS idx_categories_active ON categories (is_active);

CREATE TABLE IF NOT EXISTS questions (
  id           TEXT PRIMARY KEY,
  is_active    INTEGER NOT NULL DEFAULT 0,
  text         TEXT NOT NULL DEFAULT '',
  category     TEXT NOT NULL DEFAULT '',
  votes        INTEGER NOT NULL DEFAULT 0,
  skips        INTEGER NOT NULL DEFAULT 0,
  likes        INTEGER NOT NULL DEFAULT 0,
  dislikes     INTEGER NOT NULL DEFAULT 0,
  comments     INTEGER NOT NULL DEFAULT 0,
  created_at   INTEGER NOT NULL,
  created_by   TEXT NOT NULL DEFAULT '',
  updated_at   INTEGER NOT NULL,
  updated_by   TEXT,
  approved_at  INTEGER,
  approved_by  TEXT,
  sentence     TEXT,
  target_label TEXT
);

CREATE INDEX IF NOT EXISTS idx_questions_category ON questions (category);
CREATE INDEX IF NOT EXISTS idx_questions_active ON questions (is_active);
CREATE INDEX IF NOT EXISTS idx_questions_created_at ON questions (created_at);
CREATE INDEX IF NOT EXISTS idx_questions_approved_at ON questions (approved_at);

CREATE TABLE IF NOT EXISTS choices (
  id          TEXT PRIMARY KEY,
  question_id TEXT NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
  text        TEXT NOT NULL DEFAULT '',
  votes       INTEGER NOT NULL DEFAULT 0,
  label       TEXT,
  position    INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_choices_question ON choices (question_id, position);

CREATE TABLE IF NOT EXISTS votes (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
  choice_id   TEXT,
  created_at  INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_votes_user_question ON votes (user_id, question_id);
CREATE INDEX IF NOT EXISTS idx_votes_question ON votes (question_id);
CREATE INDEX IF NOT EXISTS idx_votes_user_created_at ON votes (user_id, created_at);

CREATE TABLE IF NOT EXISTS reactions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  type       TEXT NOT NULL,
  parent_id  TEXT NOT NULL,
  reaction   TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_reactions_user_parent ON reactions (user_id, type, parent_id);
CREATE INDEX IF NOT EXISTS idx_reactions_parent ON reactions (type, parent_id);

CREATE TABLE IF NOT EXISTS comments (
  id            TEXT PRIMARY KEY,
  type          TEXT NOT NULL,
  parent_id     TEXT NOT NULL,
  text          TEXT NOT NULL DEFAULT '',
  choice_id     TEXT,
  created_by    TEXT NOT NULL,
  name          TEXT NOT NULL DEFAULT '',
  profile_image TEXT,
  likes         INTEGER NOT NULL DEFAULT 0,
  dislikes      INTEGER NOT NULL DEFAULT 0,
  comments      INTEGER NOT NULL DEFAULT 0,
  created_at    INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_comments_parent ON comments (parent_id, created_at);
CREATE INDEX IF NOT EXISTS idx_comments_created_by ON comments (created_by);

CREATE TABLE IF NOT EXISTS chats (
  id                   TEXT PRIMARY KEY,
  participants         TEXT NOT NULL DEFAULT '[]',
  created_at           INTEGER NOT NULL,
  updated_at           INTEGER NOT NULL,
  last_message_id      TEXT,
  last_message_content TEXT
);

CREATE TABLE IF NOT EXISTS messages (
  id         TEXT PRIMARY KEY,
  chat_id    TEXT NOT NULL REFERENCES chats (id) ON DELETE CASCADE,
  sender_id  TEXT NOT NULL,
  content    TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  reply_to   TEXT
);

CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages (chat_id, created_at);

CREATE TABLE IF NOT EXISTS followings (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  type       TEXT NOT NULL,
  parent_id  TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_followings_user_parent ON followings (user_id, type, parent_id);
CREATE INDEX IF NOT EXISTS idx_followings_parent ON followings (type, parent_id);

CREATE TABLE IF NOT EXISTS blocked_users (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL,
  blocked_user_id TEXT NOT NULL,
  created_at      INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_blocked_users_pair ON blocked_users (user_id, blocked_user_id);

CREATE TABLE IF NOT EXISTS badges (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  badge      TEXT NOT NULL,
  meta       TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  expires_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_badges_user ON badges (user_id);

CREATE TABLE IF NOT EXISTS device_tokens (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  device     TEXT NOT NULL DEFAULT '',
  token      TEXT NOT NULL,
  platform   TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_device_tokens_token ON device_tokens (token);
CREATE INDEX IF NOT EXISTS idx_device_tokens_user ON device_tokens (user_id);

CREATE TABLE IF NOT EXISTS feed_items (
  id         TEXT PRIMARY KEY,
  type       TEXT NOT NULL,
  entities   TEXT NOT NULL DEFAULT '[]',
  users      TEXT NOT NULL DEFAULT '[]',
  question   TEXT,
  choice     TEXT,
  comment    TEXT,
  meta       TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_feed_items_created_at ON feed_items (created_at);

CREATE TABLE IF NOT EXISTS images (
  id             TEXT PRIMARY KEY,
  created_by     TEXT NOT NULL,
  is_uploaded    INTEGER NOT NULL DEFAULT 0,
  created_at     INTEGER NOT NULL,
  uploaded_at    INTEGER,
  path           TEXT NOT NULL DEFAULT '',
  thumbnail_path TEXT NOT NULL DEFAULT '',
  is_safe        INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_images_created_by ON images (created_by);
