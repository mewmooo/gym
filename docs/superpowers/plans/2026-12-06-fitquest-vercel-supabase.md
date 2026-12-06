# FitQuest Vercel + Supabase Deployment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make FitQuest deployable as a single Vercel project (static frontend + Express serverless function) using Supabase Postgres and Supabase Storage, with AI enabled and signed browser uploads.

**Architecture:** Vite frontend is built to `frontend/dist`; Express is compiled to `backend/dist` and exposed through `api/index.js` as a Vercel function; `vercel.json` rewrites `/api/v1/*` to the function and everything else to the SPA. Prisma talks to Supabase via a transaction pooler at runtime and a session/direct URL for migrations. Food Scanner images upload directly from the browser to Supabase Storage through signed URLs; `/analyze` downloads the object server-side and calls the AI vision model.

**Tech Stack:** Node 20, TypeScript, Express 4, Prisma 6, PostgreSQL (Supabase), `@supabase/supabase-js`, Vite 6, React 18, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-06-fitquest-vercel-supabase-design.md`

## Global Constraints

- Deployment target is **one Vercel project, one domain** (same-origin). No cross-site cookie setup.
- Vercel function timeout for `api/index.js`: **maxDuration 60**.
- Runtime DB URL is the **transaction pooler on port 6543** with `?pgbouncer=true&connection_limit=1`; migrations/seed use `DIRECT_URL` (session pooler 5432 or direct host 5432).
- Image upload max is **8 MB** (`MAX_IMAGE_BYTES = 8 * 1024 * 1024`). Signed uploads bypass Vercel's 4.5 MB body limit; the multipart path is dev/fallback only.
- Allowed image MIME types: `image/jpeg`, `image/png`, `image/webp`, `image/heic`.
- Do **not** read, print, or commit `.env` contents or any secret. Use `.env.example` only.
- Local dev (`npm run dev`) must keep working with `STORAGE_DRIVER=local` and the multipart upload path.
- AI is **optional at upload**, required at `/analyze`; when `AI_API_KEY` is empty, `/analyze` must return `AI_UNAVAILABLE` (503), never crash.
- Prisma `binaryTargets` must include `native` and `rhel-openssl-3.0.x`.

## Review Focus

Failure modes most likely to bite a real user, in priority order:

1. Image at or just over the 8 MB boundary — 8 MB must be accepted, 8 MB + 1 byte rejected with a clear message.
2. Non-image MIME (e.g. `application/pdf`) — rejected before any storage call.
3. Browser signed-upload PUT fails (CORS or bucket limit) — the UI shows an error instead of silently analyzing a missing object.
4. `/analyze` with no AI key — returns `AI_UNAVAILABLE`, does not throw an unhandled error.
5. Analyzing a scan whose storage object is missing — returns a `STORAGE_ERROR`/`NOT_FOUND`-style `ApiError`, not an unhandled 500.

Tests are added in the task that owns each behavior (1–2 in Task 3's `validate.test.ts`; 3 is a manual check in Task 5; 4–5 are manual checks in Task 4, because there is no route/UI test harness).

---

### Task 1: Repo baseline (git, ignore rules, install, build)

**Files:**
- Create: `.gitignore`

**Interfaces:**
- Consumes: nothing.
- Produces: a committed baseline where `npm install`, `npm run db:generate -w backend`, and `npm run build` succeed.

- [ ] **Step 1: Create `.gitignore`**

```gitignore
node_modules/
dist/
build/
coverage/
*.tsbuildinfo

.env
.env.*
!.env.example

uploads/
.vercel/
*.log
.DS_Store
```

- [ ] **Step 2: Initialize git**

Run: `git init`
Expected: `Initialized empty Git repository ...`

- [ ] **Step 3: Install dependencies**

Run: `npm install`
Expected: install completes, root `node_modules/` exists.

- [ ] **Step 4: Generate Prisma client**

Run: `npm run db:generate -w backend`
Expected: output includes `Generated Prisma Client`.

- [ ] **Step 5: Build both packages**

Run: `npm run build`
Expected: backend `tsc` completes and Vite prints a `dist/` build summary. If either fails for a pre-existing reason, fix it before committing.

- [ ] **Step 6: Commit baseline**

```bash
git add -A
git commit -m "chore: baseline before vercel + supabase deploy"
```

---

### Task 2: Prisma datasource for Supabase + initial migration

**Files:**
- Modify: `backend/prisma/schema.prisma`
- Modify: `backend/.env.example`
- Modify: `backend/package.json`
- Create: `backend/prisma/migrations/migration_lock.toml`
- Create: `backend/prisma/migrations/0001_init/migration.sql` (generated)

**Interfaces:**
- Consumes: Task 1 build.
- Produces: a Prisma schema with `directUrl` and Linux binary target; `npm run db:deploy -w backend` runs `prisma migrate deploy`.

- [ ] **Step 1: Update the Prisma generator and datasource**

In `backend/prisma/schema.prisma`, replace the top block with:

```prisma
generator client {
  provider      = "prisma-client-js"
  binaryTargets = ["native", "rhel-openssl-3.0.x"]
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}
```

- [ ] **Step 2: Document `DIRECT_URL` in `.env.example`**

In `backend/.env.example`, under the Database section, add:

```dotenv
# Pooled (6543) for runtime; direct/session (5432) for migrations.
# Locally set DIRECT_URL to the same value as DATABASE_URL.
DIRECT_URL=postgresql://postgres:fitquest@localhost:5433/fitquest?schema=public
```

- [ ] **Step 3: Add the `db:deploy` script**

In `backend/package.json` `scripts`, add:

```json
"db:deploy": "prisma migrate deploy"
```

- [ ] **Step 4: Generate the initial migration SQL (no DB connection needed)**

Run (from repo root):

```powershell
New-Item -ItemType Directory -Force backend\prisma\migrations\0001_init | Out-Null
Set-Location backend
npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script --output prisma/migrations/0001_init/migration.sql
Set-Location ..
```

Expected: `backend/prisma/migrations/0001_init/migration.sql` exists and starts with `-- CreateTable` / `CREATE TABLE`.

- [ ] **Step 5: Create the migration lock file**

Create `backend/prisma/migrations/migration_lock.toml`:

```toml
# Please do not edit this file manually
provider = "postgresql"
```

- [ ] **Step 6: Verify schema and client generate**

Run: `npm run db:generate -w backend`
Expected: `Generated Prisma Client` with no schema validation errors.

- [ ] **Step 7: Commit**

```bash
git add backend/prisma/schema.prisma backend/.env.example backend/package.json backend/prisma/migrations
git commit -m "feat(db): configure prisma for supabase + initial migration"
```

---

### Task 3: Storage abstraction (constants, validation, util, local + Supabase drivers)

**Files:**
- Create: `backend/src/integrations/storage/constants.ts`
- Create: `backend/src/integrations/storage/validate.ts`
- Create: `backend/src/integrations/storage/util.ts`
- Create: `backend/src/integrations/storage/supabase.ts`
- Create: `backend/src/integrations/storage/index.ts`
- Modify: `backend/src/integrations/storage/local.ts`
- Modify: `backend/src/config/env.ts`
- Modify: `backend/package.json`
- Modify: `backend/.env.example`
- Test: `backend/src/integrations/storage/validate.test.ts`
- Test: `backend/src/integrations/storage/util.test.ts`

**Interfaces:**
- Consumes: Task 2 Prisma client (not needed at runtime here).
- Produces:
  - `storageMode(): 'local' | 'supabase'`
  - `storeImage(file: Express.Multer.File, userId: string): Promise<{ key: string; url: string; buffer: Buffer; mimetype: string }>`
  - `createSignedUpload(meta: { filename: string; contentType: string; size: number }, userId: string): Promise<{ key: string; path: string; signedUrl: string; token: string; publicUrl: string }>`
  - `readImage(key: string): Promise<Buffer>`
  - `toDataUrl(buffer: Buffer, mimetype: string): string`
  - `validateImage(file: Express.Multer.File): void`
  - `validateImageMeta(contentType: string, size: number): void`

- [ ] **Step 1: Write failing tests for validation and util**

Create `backend/src/integrations/storage/validate.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { MAX_IMAGE_BYTES } from './constants.js';
import { validateImageMeta } from './validate.js';

describe('validateImageMeta', () => {
  it('accepts an image at the 8MB boundary', () => {
    expect(() => validateImageMeta('image/jpeg', MAX_IMAGE_BYTES)).not.toThrow();
  });

  it('rejects one byte over the 8MB boundary', () => {
    expect(() => validateImageMeta('image/jpeg', MAX_IMAGE_BYTES + 1)).toThrow(/8MB/);
  });

  it('rejects a non-image MIME type', () => {
    expect(() => validateImageMeta('application/pdf', 1024)).toThrow(/JPEG, PNG, WEBP, atau HEIC/);
  });

  it('accepts every allowed image type', () => {
    for (const mime of ['image/jpeg', 'image/png', 'image/webp', 'image/heic']) {
      expect(() => validateImageMeta(mime, 1024)).not.toThrow();
    }
  });
});
```

Create `backend/src/integrations/storage/util.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { toDataUrl } from './util.js';

describe('toDataUrl', () => {
  it('base64-encodes the buffer with the given MIME type', () => {
    expect(toDataUrl(Buffer.from('hi'), 'image/jpeg')).toBe('data:image/jpeg;base64,aGk=');
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -w backend -- storage`
Expected: FAIL — module `./constants.js` / `./validate.js` / `./util.js` not found.

- [ ] **Step 3: Implement `constants.ts`, `validate.ts`, `util.ts`**

`backend/src/integrations/storage/constants.ts`:

```ts
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8MB
export const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic']);

export function imageExtension(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  return ['jpg', 'jpeg', 'png', 'webp', 'heic'].includes(ext) ? ext : 'jpg';
}
```

`backend/src/integrations/storage/validate.ts`:

```ts
import { ApiError } from '../../lib/errors.js';
import { ALLOWED_IMAGE_MIME, MAX_IMAGE_BYTES } from './constants.js';

export function validateImageMeta(contentType: string, size: number): void {
  if (!ALLOWED_IMAGE_MIME.has(contentType)) {
    throw ApiError.validation('Format gambar harus JPEG, PNG, WEBP, atau HEIC');
  }
  if (size > MAX_IMAGE_BYTES) {
    throw ApiError.validation('Ukuran gambar maksimal 8MB');
  }
}

export function validateImage(file: Express.Multer.File): void {
  if (!file) throw ApiError.validation('File gambar wajib diunggah');
  validateImageMeta(file.mimetype, file.size);
}
```

`backend/src/integrations/storage/util.ts`:

```ts
export function toDataUrl(buffer: Buffer, mimetype: string): string {
  return `data:${mimetype};base64,${buffer.toString('base64')}`;
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -w backend -- storage`
Expected: PASS (5 tests).

- [ ] **Step 5: Add the Supabase dependency**

Run: `npm install @supabase/supabase-js -w backend`
Expected: `@supabase/supabase-js` appears in `backend/package.json` dependencies.

- [ ] **Step 6: Add Supabase env vars to the config schema**

In `backend/src/config/env.ts`, add inside `z.object({ ... })`:

```ts
SUPABASE_URL: z.string().optional().default(''),
SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
SUPABASE_STORAGE_BUCKET: z.string().default('fitquest'),
```

- [ ] **Step 7: Document the new env vars**

In `backend/.env.example`, under Storage, add:

```dotenv
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_STORAGE_BUCKET=fitquest
```

- [ ] **Step 8: Update `local.ts` to use shared constants and add `readImage`**

Rewrite `backend/src/integrations/storage/local.ts` so it imports `MAX_IMAGE_BYTES`/`ALLOWED_IMAGE_MIME`/`imageExtension` from `constants.js`, delegates validation to `validateImage` from `validate.js`, keeps `storeImage`, and adds:

```ts
export async function readImage(key: string): Promise<Buffer> {
  const absolute = path.resolve(env.STORAGE_LOCAL_DIR, key);
  return fs.readFile(absolute);
}
```

Remove the local `toDataUrl` export (it moves to `util.ts`).

- [ ] **Step 9: Implement the Supabase driver `supabase.ts`**

Create `backend/src/integrations/storage/supabase.ts` with a lazily created service-role client and these exports: `createSignedUpload`, `storeImage`, `readImage`. Use `createSignedUploadUrl(path)` for signing, `getPublicUrl(path)` for the read URL, `download(key)` for `readImage`, and `upload(key, buffer, { contentType })` for the server-side fallback. Throw `ApiError('STORAGE_ERROR', ...)` when `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` are empty or a storage call fails. Build object paths as `food-scans/<userId>/<uuid>.<ext>` using `crypto.randomUUID()` and `imageExtension(filename)`.

- [ ] **Step 10: Implement the dispatcher `index.ts`**

Create `backend/src/integrations/storage/index.ts` exporting `storageMode`, `storeImage`, `createSignedUpload`, `readImage`, and re-exporting `toDataUrl` from `util.js`. `storageMode()` returns `'supabase'` when `env.STORAGE_DRIVER === 'supabase'`, otherwise `'local'`. `readImage` and `storeImage` dispatch by mode; `createSignedUpload` throws `ApiError('STORAGE_ERROR', 'Signed upload hanya tersedia untuk driver supabase')` in local mode.

- [ ] **Step 11: Typecheck and run the storage tests**

Run: `npm run build -w backend`
Expected: PASS.
Run: `npm test -w backend -- storage`
Expected: PASS.

- [ ] **Step 12: Commit**

```bash
git add backend/src/integrations/storage backend/src/config/env.ts backend/.env.example backend/package.json backend/package-lock.json
git commit -m "feat(storage): add supabase driver with signed uploads and shared validation"
```

---

### Task 4: Food Scanner routes (upload-mode, upload-url, storage-aware analyze)

**Files:**
- Modify: `backend/src/modules/food-scanner/routes.ts`

**Interfaces:**
- Consumes: Task 3 `storageMode`, `storeImage`, `createSignedUpload`, `readImage`, `toDataUrl`.
- Produces:
  - `GET /api/v1/nutrition/scanner/upload-mode` → `{ success, data: { mode: 'signed' | 'multipart' }, message }`
  - `POST /api/v1/nutrition/scanner/upload-url` → `{ success, data: { scanId, path, signedUrl, token, publicUrl }, message }`
  - `POST /api/v1/nutrition/scanner/upload` keeps the multipart contract `{ scanId, imageUrl }` and no longer requires AI.

- [ ] **Step 1: Switch storage imports**

In `backend/src/modules/food-scanner/routes.ts`, replace the import from `../../integrations/storage/local.js` with:

```ts
import { createSignedUpload, readImage, storageMode, storeImage, toDataUrl } from '../../integrations/storage/index.js';
```

- [ ] **Step 2: Remove the AI gate from `/upload`**

Delete the `if (!isAiConfigured()) { throw new ApiError('AI_UNAVAILABLE', ...) }` block at the top of the `/upload` handler. Leave `isAiConfigured` imported only if still used elsewhere in the file; otherwise remove the import.

- [ ] **Step 3: Add `GET /upload-mode`**

Add before `/upload`:

```ts
scannerRouter.get('/upload-mode', (_req, res) => {
  res.json(ok({ mode: storageMode() }));
});
```

- [ ] **Step 4: Add `POST /upload-url`**

Add a handler with this schema and body:

```ts
scannerRouter.post(
  '/upload-url',
  validate(
    z.object({
      filename: z.string().min(1).max(255),
      contentType: z.string(),
      size: z.number().int().positive(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const meta = req.body as { filename: string; contentType: string; size: number };
    const stored = await createSignedUpload(meta, req.userId!);
    const record = await prisma.foodScanRecord.create({
      data: { userId: req.userId!, imageKey: stored.key, imageUrl: stored.publicUrl, status: 'pending' },
    });
    res.status(201).json(
      ok(
        { scanId: record.id, path: stored.path, signedUrl: stored.signedUrl, token: stored.token, publicUrl: stored.publicUrl },
        'URL upload dibuat',
      ),
    );
  }),
);
```

- [ ] **Step 5: Make `/analyze` read the object through the storage driver**

Replace the `fs`/`path`/`STORY_LOCAL_DIR` block in `/analyze` with:

```ts
const buffer = await readImage(record.imageKey);
const dataUrl = toDataUrl(buffer, 'image/jpeg');
```

Keep the downstream `analyzeFoodImage(dataUrl, clarification)` call unchanged. Ensure missing objects surface as `ApiError` from `readImage`, not an unhandled rejection.

- [ ] **Step 6: Verify the backend builds**

Run: `npm run build -w backend`
Expected: PASS.

- [ ] **Step 7: Note the manual smoke checks**

These require a running server and are confirmed in Task 9/deploy:
- `GET /api/v1/nutrition/scanner/upload-mode` returns `signed` when `STORAGE_DRIVER=supabase`, `multipart` locally.
- `POST /upload-url` with `application/pdf` returns 422 with the format message; with `size` > 8MB returns 422 with the 8MB message.
- `/analyze` with no `AI_API_KEY` returns 503 `AI_UNAVAILABLE`.

- [ ] **Step 8: Commit**

```bash
git add backend/src/modules/food-scanner/routes.ts
git commit -m "feat(scanner): signed upload endpoints and storage-aware analysis"
```

---

### Task 5: Frontend signed-upload flow

**Files:**
- Modify: `frontend/src/hooks/queries.ts`
- Test: manual (frontend has no test runner)

**Interfaces:**
- Consumes: Task 4 endpoints.
- Produces: `useUploadFoodScan()` returns `{ scanId: string; imageUrl: string }` in both modes.

- [ ] **Step 1: Add a cached upload-mode helper and rewrite `useUploadFoodScan`**

In `frontend/src/hooks/queries.ts`, replace the existing `useUploadFoodScan` with a helper + mutation:

```ts
type ScannerUploadMode = 'signed' | 'multipart';

let scannerModePromise: Promise<ScannerUploadMode> | null = null;

function getScannerUploadMode(): Promise<ScannerUploadMode> {
  if (!scannerModePromise) {
    scannerModePromise = api
      .get<{ mode: ScannerUploadMode }>('/nutrition/scanner/upload-mode')
      .then((r) => r.mode)
      .catch(() => 'multipart' as const);
  }
  return scannerModePromise;
}

export const useUploadFoodScan = () =>
  useMutation({
    mutationFn: async (file: File) => {
      const mode = await getScannerUploadMode();
      if (mode === 'multipart') {
        const formData = new FormData();
        formData.append('image', file);
        return api.upload<{ scanId: string; imageUrl: string }>('/nutrition/scanner/upload', formData);
      }

      const contentType = file.type || 'image/jpeg';
      const meta = await api.post<{
        scanId: string;
        signedUrl: string;
        token: string;
        path: string;
        publicUrl: string;
      }>('/nutrition/scanner/upload-url', { filename: file.name, contentType, size: file.size });

      const put = await fetch(meta.signedUrl, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: file,
      });
      if (!put.ok) throw new Error(`Upload ke storage gagal (${put.status})`);
      return { scanId: meta.scanId, imageUrl: meta.publicUrl };
    },
  });
```

- [ ] **Step 2: Typecheck the frontend**

Run: `npm run typecheck -w frontend`
Expected: PASS.

- [ ] **Step 3: Build the frontend**

Run: `npm run build -w frontend`
Expected: PASS.

- [ ] **Step 4: Note the manual check**

After deployment (Task 9), upload a photo > 4.5 MB from the browser: it must succeed directly to Supabase Storage and then analyze; a forced CORS/limit failure must show the "Upload ke storage gagal" error, not proceed to analyze.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/hooks/queries.ts
git commit -m "feat(scanner): upload images directly to supabase storage"
```

---

### Task 6: Vercel project config (serverless entry + rewrites)

**Files:**
- Create: `api/index.js`
- Create: `api/package.json`
- Create: `vercel.json`
- Modify: `backend/package.json` (ensure `postinstall` generates Prisma)
- Modify: root `package.json` (add `db:deploy` passthrough)

**Interfaces:**
- Consumes: Task 2 build output `backend/dist/app.js`.
- Produces: a Vercel build that serves `frontend/dist` and routes `/api/v1/*` to `api/index.js`.

- [ ] **Step 1: Create the serverless entry**

`api/index.js`:

```js
import { createApp } from '../backend/dist/app.js';

export default createApp();
```

- [ ] **Step 2: Mark the entry as ESM**

`api/package.json`:

```json
{ "type": "module" }
```

- [ ] **Step 3: Add a Prisma `postinstall` hook**

In `backend/package.json` `scripts`, add:

```json
"postinstall": "prisma generate"
```

- [ ] **Step 4: Add `vercel.json`**

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "buildCommand": "npm run db:generate -w backend && npm run build",
  "outputDirectory": "frontend/dist",
  "installCommand": "npm install",
  "functions": {
    "api/index.js": {
      "maxDuration": 60,
      "includeFiles": [
        "node_modules/.prisma/**",
        "node_modules/@prisma/client/**",
        "node_modules/@prisma/engines/**"
      ]
    }
  },
  "rewrites": [
    { "source": "/api/v1/(.*)", "destination": "/api/index" },
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

- [ ] **Step 5: Add the root DB passthrough script**

In root `package.json` `scripts`, add:

```json
"db:deploy": "npm run db:deploy -w backend"
```

- [ ] **Step 6: Validate JSON and build**

Run: `node -e "JSON.parse(require('fs').readFileSync('vercel.json','utf8')); console.log('vercel.json ok')"`
Expected: `vercel.json ok`.
Run: `npm run build`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add api vercel.json backend/package.json package.json
git commit -m "feat(deploy): add vercel serverless entry and rewrites"
```

---

### Task 7: RLS defense-in-depth migration

**Files:**
- Create: `backend/prisma/migrations/0002_rls/migration.sql`

**Interfaces:**
- Consumes: Task 2 initial migration.
- Produces: a second migration that enables row-level security on all existing `public` tables (deny-all for anon/authenticated; Prisma owner still works).

- [ ] **Step 1: Write the RLS migration**

`backend/prisma/migrations/0002_rls/migration.sql`:

```sql
-- Defense in depth: the app accesses data only through Prisma (owner role).
-- Enable RLS with no policies so Supabase's Data API roles cannot read/write.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', r.tablename);
  END LOOP;
END $$;
```

- [ ] **Step 2: Verify migration files are present and ordered**

Run: `Get-ChildItem backend\prisma\migrations -Recurse -Name | Sort-Object`
Expected: `0001_init/migration.sql`, `0002_rls/migration.sql`, `migration_lock.toml`.

- [ ] **Step 3: Commit**

```bash
git add backend/prisma/migrations/0002_rls
git commit -m "feat(db): enable RLS deny-all on public tables"
```

---

### Task 8: Deployment guide (`docs/DEPLOY.md`)

**Files:**
- Create: `docs/DEPLOY.md`

**Interfaces:**
- Consumes: Tasks 2–7.
- Produces: a step-by-step guide a non-author can follow to create Supabase resources and deploy on Vercel.

- [ ] **Step 1: Write `docs/DEPLOY.md`**

Include, in order and with exact commands/values:

1. **Supabase project**: create project; copy the **transaction pooler** string (6543) → `DATABASE_URL` with `?pgbouncer=true&connection_limit=1`; copy the **session pooler/direct** string (5432) → `DIRECT_URL`.
2. **Storage**: create a **public** bucket named `fitquest`; set file size limit ≥ 8 MB; allow the Vercel origin for browser `PUT` (CORS).
3. **Apply schema + seed** (locally, pointing at Supabase):
   ```bash
   $env:DATABASE_URL="<6543 pooled>"
   $env:DIRECT_URL="<5432 direct>"
   npm run db:deploy
   npm run db:seed -w backend
   ```
4. **Vercel import**: push repo to GitHub, import into Vercel, set Root Directory to repo root; `vercel.json` supplies build/output/rewrites.
5. **Vercel env vars (Production scope only)**: list every required variable from the spec §6.5, including `NODE_ENV=production`, `FRONTEND_URL=https://<app>.vercel.app`, `COOKIE_SECURE=true`, `JWT_SECRET`, `STORAGE_DRIVER=supabase`, `SUPABASE_*`, and the AI vars (`AI_GATEWAY_URL`, `AI_API_KEY`, `AI_MODEL_TEXT`, `AI_MODEL_VISION`).
6. **Verify**: `GET https://<app>.vercel.app/api/v1/health` → `{ success: true }`; register/login; seed data visible; scanner upload + analyze.
7. **Troubleshooting**: Prisma "Query engine not found" → adjust `includeFiles`; browser upload CORS → fix bucket allowed origins; pooled connection errors → confirm `pgbouncer=true`.

- [ ] **Step 2: Commit**

```bash
git add docs/DEPLOY.md
git commit -m "docs: add supabase + vercel deployment guide"
```

---

### Task 9: Final verification

**Files:**
- None (verification only).

**Interfaces:**
- Consumes: all prior tasks.
- Produces: evidence that the repo is deploy-ready.

- [ ] **Step 1: Clean install and build**

Run: `npm install`
Run: `npm run build`
Expected: both succeed.

- [ ] **Step 2: Run the backend test suite**

Run: `npm test -w backend`
Expected: all tests pass, including `validate.test.ts` and `util.test.ts`.

- [ ] **Step 3: Confirm no secrets are tracked**

Run: `git status --porcelain`
Expected: no `backend/.env`, no `.env`, no `uploads/`, no `node_modules/`, no `dist/` entries.

- [ ] **Step 4: Review the manual deployment checks**

Confirm with the user before the first deploy:
- 8 MB accepted / 8 MB + 1 rejected (Task 4 route).
- `/analyze` without AI key returns 503 (Task 4).
- Browser upload > 4.5 MB succeeds via signed URL (Task 5).
- Missing storage object returns a clean error (Task 4).

- [ ] **Step 5: Commit any verification fixups**

```bash
git add -A
git commit -m "chore: final verification fixes"
```

(If there is nothing to commit, skip.)

---

## Execution Handoff

Plan saved to `docs/superpowers/plans/2026-12-06-fitquest-vercel-supabase.md`. Tasks are highly sequential (storage abstraction feeds routes, routes feed the frontend) and a shipped mistake is mostly caught by typecheck/build and the storage boundary tests, so **native execution** is the cheaper, appropriate choice unless independent review is preferred.
