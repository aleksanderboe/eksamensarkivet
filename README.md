# Exam Archive

A website for collecting and browsing past university exam papers. Students can find old exams and solutions to practice for their courses.

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:5174](http://localhost:5174). This runs the site and upload API locally.

Without Supabase configured, the site uses the static catalog in `src/data/catalog.ts`.

## Step 1: Supabase database (current)

Course and exam metadata is stored in Supabase. PDFs still live in `public/exams/` for now.

### 1. Create a Supabase project

1. Go to [supabase.com](https://supabase.com) and create a project
2. Open **SQL Editor** and run:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_admin_auth.sql`

### 2. Configure environment variables

```bash
cp .env.example .env
```

Fill in from **Project Settings ? API**:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (for seeding only ù never commit or expose in frontend)

### 3. Seed existing data

```bash
npm run seed
```

This imports all courses and exams from `src/data/catalog.ts` into Supabase.

### 4. Run the site

```bash
npm run dev
```

The app reads from Supabase when env vars are set. If Supabase is unavailable, it falls back to the static catalog.

## Step 2: Admin login

Admins sign in at `/admin/login`. Only emails listed in the `admin_users` table can access `/admin`.

### 1. Run the admin migration

In Supabase **SQL Editor**, run `supabase/migrations/002_admin_auth.sql` (if you have not already).

### 2. Create an auth user

In Supabase **Authentication ? Users ? Add user**, create a user with your email and password.

### 3. Allowlist the email as admin

```bash
npm run add-admin -- you@example.com
```

### 4. Sign in

Open [http://localhost:5174/admin/login](http://localhost:5174/admin/login) and sign in.

Non-admin accounts are rejected even if they exist in Supabase Auth.

## Step 3: Cloudflare R2 (PDF storage)

PDFs are stored in Cloudflare R2 instead of git. A Netlify Function handles admin uploads.

### 1. Create an R2 bucket

1. Cloudflare Dashboard ? **R2** ? **Create bucket** (e.g. `exam-archive`)
2. **Settings ? Public access** ? allow public reads (or attach a custom domain)
3. Copy the public bucket URL (e.g. `https://pub-xxxxx.r2.dev`)
4. **Manage R2 API Tokens** ? create token with read/write on the bucket

### 2. Add R2 variables to `.env`

See `.env.example` for `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`.

### 3. Migrate existing PDFs (one-time)

```bash
npm run migrate:r2:dry   # preview
npm run migrate:r2       # upload + update Supabase URLs
```

### 4. Upload new exams

Use the form at `/admin` (requires admin login). Locally, run:

```bash
npm run dev
```

Open [http://localhost:5174/admin](http://localhost:5174/admin). This starts Vite and the upload API together. You do **not** need a linked Netlify site for local dev.

### Netlify production

Add all `.env` variables in **Site settings ? Environment variables** (including R2 keys and Supabase keys). Functions need the same R2 and Supabase vars at runtime.

## Roadmap

| Step | Status | Description |
|------|--------|-------------|
| 1 | Done | Supabase schema + read from database |
| 2 | Done | Admin auth (Supabase Auth) |
| 3 | Done | Cloudflare R2 + upload API + admin upload form |
| 4 | Next | Course management, edit/delete exams |

## Deploy (Netlify)

Build command: `npm run build`  
Publish directory: `dist`

Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Netlify **Environment variables**, plus all `R2_*` variables for uploads.

## Build

```bash
npm run build
npm run preview
```
