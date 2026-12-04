-- Tenant schema, step 2: question choices move from the questions.choices JSON
-- column into their own table.
--
-- Rows are copied once per question: a question that already has rows in
-- `choices` is skipped, so replaying this file never overwrites live vote
-- counters. questions.choices is dropped by 0003_tenant_drop_question_choices_json.sql.

CREATE TABLE IF NOT EXISTS choices (
  id          TEXT PRIMARY KEY,
  question_id TEXT NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
  text        TEXT NOT NULL DEFAULT '',
  votes       INTEGER NOT NULL DEFAULT 0,
  label       TEXT,
  position    INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_choices_question ON choices (question_id, position);

-- The Worker wrote `id`, the admin API wrote `_id`: accept both.
INSERT OR IGNORE INTO choices (id, question_id, text, votes, label, position)
SELECT
  COALESCE(json_extract(j.value, '$.id'), json_extract(j.value, '$._id')),
  q.id,
  COALESCE(json_extract(j.value, '$.text'), ''),
  CAST(COALESCE(json_extract(j.value, '$.votes'), 0) AS INTEGER),
  NULLIF(json_extract(j.value, '$.label'), ''),
  CAST(j.key AS INTEGER)
FROM questions AS q,
  json_each(
    CASE WHEN json_valid(q.choices)
      THEN (CASE WHEN json_type(q.choices) = 'array' THEN q.choices ELSE '[]' END)
      ELSE '[]'
    END
  ) AS j
WHERE NOT EXISTS (SELECT 1 FROM choices AS existing WHERE existing.question_id = q.id)
  AND COALESCE(json_extract(j.value, '$.id'), json_extract(j.value, '$._id'), '') <> '';

INSERT OR IGNORE INTO schema_migrations (version, applied_at)
VALUES (2, CAST(strftime('%s', 'now') AS INTEGER) * 1000);
