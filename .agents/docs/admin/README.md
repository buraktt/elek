# Admin

[Back to the docs map](../index.md).

TanStack Start app in `admin/`: React 19, TypeScript, Tailwind, file-based
routing, Nitro output, npm.

- Pages: `admin/src/routes/`; the generated route tree is
  `admin/src/routeTree.gen.ts` (do not edit).
- Server-side handlers and data access: `admin/src/routes/api/` and
  `admin/src/server/`.
- Client API helpers: `admin/src/lib/api/`; auth wrapper:
  `admin/src/lib/fetchWithAuth.ts`.
- UI primitives: `admin/src/components/ui/`.
- Environment variables: `MONGO_URI`, `DB_NAME`, `QDRANT_HOSTNAME`,
  `QDRANT_TLS_ENABLED`, `QDRANT_API_KEY`, `OLLAMA_URL`,
  `VITE_S3_PUBLIC_URL`, `NODE_ENV`. Names only are in `.env.example`.

Commands: `mise run admin-install`, `admin-dev`, `admin-build`, `admin-serve`,
`admin-test`, `admin-lint`, `admin-fmt`, `admin-generate-embeddings`,
`admin-docker-build` (no Dockerfile in the source, so it currently fails).

There is no Dockerfile and no bundled deploy config; the source README suggests
Vercel/Netlify. See [`../releases.md`](../releases.md). Product rules for agents
are in `admin/AGENTS.md`. Tests: [`../testing.md`](../testing.md).
