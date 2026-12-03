# Standalone website

This directory is a complete project. Use this folder as its own repository and Vercel project root. No parent or sibling source directories are required.

Requires Node >=22.23.2 and Corepack. From this folder:

```sh
cp .env.example .env.local
bash scripts/pnpm.sh install --frozen-lockfile
bash scripts/pnpm.sh dev
```

Verification and production build:

```sh
bash scripts/pnpm.sh test
bash scripts/pnpm.sh typecheck
bash scripts/pnpm.sh build
bash scripts/pnpm.sh start
```

On Vercel, configure `NEXT_PUBLIC_API_URL` with the deployed backend's `/api/v1` URL before building. Use production HTTPS origins in backend CORS settings. Cross-domain cookies/CSRF, realtime and persistent uploads must be verified with the actual hosting domains before release; separating folders does not resolve hosting-domain behavior.

`packages/` contains private local copies of this app's libraries; it has no dependency on the other frontend. `branding/` JSON is public configuration/test fixtures; images and runtime configuration are served by the backend. No local credentials, uploads, or database are copied.

The backend is the authoritative API contract source. After API changes, generate its `contracts/generated.ts`, copy that file to this project's `packages/types/src/generated.ts`, and run this project's checks. The two frontends can then be released independently.

These folders are snapshots of the current working source. Future edits here do not automatically update the original monorepo or the other standalone frontend.

This is the primary website project at `/Users/macbookm1pro/Personal Projects/Bakery/website`. Its old `Bakery_System/website` and `Bakery_System/apps/website` copies have been retired. `public/branding/` includes the website image assets; backend asset URLs and uploaded media remain provided by the configured API. `docs/` contains copied feature documentation, and `migration/` records the verified transfer and previous workspace-specific configuration.
