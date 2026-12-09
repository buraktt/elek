# Shared app strings

[← docs index](index.md)

Both mobile apps get all UI copy from one file: `strings/strings.json`. Nothing
else holds app text.

- Shape: `{ "<section>": { "<key>": "<Turkish copy>" } }`, section and key in
  camelCase. A value may also be a list of `{title, body}` items (the terms).
- `scripts/strings.mjs` (`mise run strings`) generates
  `ios/elek/Common/LocalizedStrings.swift` (`LocalizedStrings.<Section>.<key>`) and
  `android/app/src/main/res/values/strings_shared.xml` (`<section>_<key>` in snake
  case; list items become `<name>_<n>_title` / `<name>_<n>_body`). Never edit the
  generated files; commit them together with the source.
- `mise run strings -- --check` fails when a generated file is stale. `mise run check`
  and `mise run lint` run it.
- Placeholders use only the Android positional form, `%1$s` and `%1$d`; the Swift
  output rewrites `%N$s` to `%N$@`.
- One key for one meaning: reuse an existing key (for example `common.retry`)
  before adding a new one, on both platforms.
- Not shared: the launcher label `app_name` (differs per Android flavor) and
  non-UI text.
