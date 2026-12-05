-- Question moderation is a workflow separate from question targeting.
--
-- `questions.target_label` is a single label used by the mobile API to choose
-- who may receive the question. The admin's transfer moderation stores a list
-- of workflow labels ("later", "delete", "redact", "enrich", "rephrase",
-- "label") plus when/who moderated it. Those were separate Mongo fields
-- (`moderationLabels`, `isTransferModerated`, `transferModeratedAt`,
-- `transferModeratedBy`) and must not be written into `target_label`.
--
-- Older mongo-to-d1 imports folded both fields into `target_label` and used
-- `approved_at` as the transfer moderation time. This file repairs that data:
-- a JSON array in `target_label` is moderation, never a target label.
--
-- Idempotent: CREATE IF NOT EXISTS, INSERT OR IGNORE, and the UPDATE matches
-- only rows that still carry a JSON array in `target_label`.

CREATE TABLE IF NOT EXISTS question_moderation (
  question_id           TEXT PRIMARY KEY REFERENCES questions (id) ON DELETE CASCADE,
  transfer_moderated    INTEGER NOT NULL DEFAULT 0,
  transfer_moderated_at INTEGER,
  transfer_moderated_by TEXT,
  moderation_labels     TEXT NOT NULL DEFAULT '[]'
);

CREATE INDEX IF NOT EXISTS idx_question_moderation_pending
  ON question_moderation (transfer_moderated, transfer_moderated_at);

INSERT OR IGNORE INTO question_moderation
  (question_id, transfer_moderated, transfer_moderated_at, transfer_moderated_by, moderation_labels)
SELECT
  id,
  1,
  approved_at,
  NULLIF(approved_by, ''),
  target_label
FROM questions
WHERE target_label IS NOT NULL
  AND json_valid(target_label)
  AND json_type(target_label) = 'array';

UPDATE questions
SET target_label = NULL
WHERE target_label IS NOT NULL
  AND json_valid(target_label)
  AND json_type(target_label) = 'array';
