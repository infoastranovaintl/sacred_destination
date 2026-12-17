# Sacred Destination

Travel agency website, customer portal and management platform.

## What is included

- Public website: home page, destinations, trip planner, travel journal, legal pages and contact.
- Customer portal: dashboard, bookings, documents, saved items, notifications, support and profile.
- Management platform: admin, manager and booking staff workspaces for bookings, enquiries, support, content, media, reports, users, roles and settings.
- Local development database with demo seed data, plus Neon PostgreSQL, Vercel Blob and Resend support for production.

## Tech stack

- Next.js 16 (App Router), React 19 and TypeScript
- Tailwind CSS 4 with project theme tokens
- Drizzle ORM with PostgreSQL
- Neon serverless PostgreSQL in production
- Embedded PGlite database for local development
- Vercel Blob for production media uploads
- Resend for transactional email

## Requirements

- Node.js 20.9 or newer (22 is recommended; see `.nvmrc`)
- npm 10 or newer

## Local development

```bash
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

Open `http://127.0.0.1:3000`.

Local demo accounts are written to `.data/seed-credentials.json` after seeding. That file is ignored by git. Do not commit it.

If you only need an empty local database, run `npm run db:migrate` and skip `npm run db:seed`.

## Environment variables

Copy `.env.example` to `.env.local` and set the values you need.

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | Production | Public site URL used in metadata, sitemap and auth email links. |
| `DATABASE_URL` | Production | Neon PostgreSQL connection string. Local development falls back to PGlite when it is not set. |
| `PGLITE_DATA_DIR` | No | Local PGlite data folder. Default: `.data/pglite`. |
| `BLOB_READ_WRITE_TOKEN` | Production uploads | Vercel Blob token for media uploads. |
| `ALLOW_LOCAL_UPLOADS` | No | Set to `true` only for a single self-hosted server with a persistent disk. |
| `RESEND_API_KEY` | Production email | Resend API key for verification, reset, booking and notification emails. |
| `EMAIL_FROM` | Production email | Sender address for Resend, for example `Sacred Destination <hello@example.com>`. |
| `SUPER_ADMIN_EMAIL` | Production setup | Email for the first super admin account. |
| `SUPER_ADMIN_PASSWORD` | Production setup | Password with at least 12 characters, a letter and a number. |
| `SUPER_ADMIN_NAME` | No | Display name for the super admin account. |
| `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` | Multi-instance self-hosting | Shared base64 key for server actions across multiple server instances. |

Never commit `.env.local` or real credentials.

## Database commands

| Command | What it does |
| --- | --- |
| `npm run db:generate` | Generate Drizzle migrations from schema changes. |
| `npm run db:migrate` | Apply migrations to Neon when `DATABASE_URL` is set, otherwise to local PGlite. |
| `npm run db:seed` | Seed demo content into the local database. Remote seeding is blocked unless explicitly enabled. |
| `npm run db:reset` | Rebuild the local PGlite database with migrations and demo seed data. Refuses remote databases. |
| `npm run provision:super-admin` | Create or update the production super admin account and ensure base roles and permissions exist. |

## Deploy to Vercel

1. Create a Neon PostgreSQL database and copy its connection string.
2. Create a Vercel Blob store and copy `BLOB_READ_WRITE_TOKEN`.
3. Create a Resend API key and verify the sender domain.
4. Import this repository into Vercel.
5. Add these environment variables in Vercel for Production:
   - `DATABASE_URL`
   - `NEXT_PUBLIC_APP_URL` (your final site URL)
   - `BLOB_READ_WRITE_TOKEN`
   - `RESEND_API_KEY`
   - `EMAIL_FROM`
6. Set the build command to `npm run build`. The default install command `npm install` works.
7. Apply database migrations from a trusted machine with the production `DATABASE_URL`:

   ```bash
   npm run db:migrate
   ```

8. Provision the first super admin:

   ```bash
   SUPER_ADMIN_EMAIL=admin@example.com \
   SUPER_ADMIN_PASSWORD='use-a-long-unique-password' \
   SUPER_ADMIN_NAME='Agency Director' \
   npm run provision:super-admin
   ```

9. Deploy. Do not set `SEED_DEMO_DATA=true` in production.

## Self-hosting

```bash
npm ci
npm run build
npm start
```

`npm start` runs `next start` on `0.0.0.0:3000` by default. Put a reverse proxy such as nginx in front of it and use HTTPS.

For multiple server instances, set the same `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` during build and runtime. Use `BLOB_READ_WRITE_TOKEN` for uploads. Only use `ALLOW_LOCAL_UPLOADS=true` when one server has a persistent disk.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the local development server. |
| `npm run build` | Create a production build. |
| `npm start` | Start the production server. |
| `npm run lint` | Run ESLint. |
| `npm run typecheck` | Run TypeScript checks. |
| `npm run theme:build` | Generate theme CSS from TypeScript theme tokens. |

## Security notes

- Passwords are stored as salted scrypt hashes.
- Sessions use HTTP-only cookies and are stored as hashed tokens.
- Access control is checked on the server with role permissions.
- Demo seed data is blocked for remote databases unless explicitly enabled.
- Media uploads validate file size and magic bytes.
- Security headers are set in `next.config.ts`.
