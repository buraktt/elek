---
name: api-bruno
description: Add or change a Bruno request for the API collection.
---

# Add a Bruno request

1. Use the folder for the domain under `bruno/`; create it with a `folder.bru`
   when the domain is new.
2. Name the file after the endpoint (`update_categories.bru`) and give it a
   `meta` block with `name`, `type: http` and a `seq` after the existing files.
3. Use the `http` block for method, `url` and `body: json`; keep `auth: inherit`
   so the collection bearer token is used.
4. Put the payload in the `body` block.
5. Point local requests at `{{API_URL}}`; do not hard-code hosts.
6. Verify by running the request in Bruno against `mise run api-dev` (port
   8788, the Worker dev server).

Checklist:

- [ ] File lives in the matching domain folder
- [ ] `meta.seq` keeps request order
- [ ] No secrets or tokens committed
- [ ] Request matches the handler and its test

See `.agents/docs/api/README.md` and `bruno/`.
