# Migrations

Numbered, single-use Go programs applied with `go run`. The API has no automatic
runner: each file connects with `MONGO_URI`, applies its change and records its
name in the `migrations` collection.

Rules:

- Files are `NNNN_description.go`, `package main`; numbers are never reused.
- A merged migration is immutable. Fix a mistake with a new, higher number.
- Make the change idempotent, or check the `migrations` collection first.

See `.agents/skills/api-migration/SKILL.md`.
