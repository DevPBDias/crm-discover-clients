# Implementation Plan — LeadHunter AI Sprint 1

> **This plan is decomposed into FEAT artifacts under `.agents/tasks/task-leadhunter-sprint1/`.
> The workflow is running individual FEAT coder steps per feature. This file is the fallback
> for the original build-loop in case the workflow tail replacement is not applied.**

---

## Context

- **Workspace:** `c:\Users\User\Desktop\Projetos\crm-discover-clients`
- **State:** Empty repo (only `.git/`, `README.md`, `docs/`, `.env.example`). No Next.js project yet.
- **Node:** 22.13.0 / npm 11.6.2
- **Key package versions confirmed:** next@16.5.2, tailwindcss@4.3.5, @supabase/supabase-js@2.120.1, @supabase/ssr@0.12.7, @tanstack/react-query@5.108.7, zod@4.6.7
- **Package manager:** npm (use `npm install`, not pnpm, despite README)
- **Tailwind v4:** No `tailwind.config.js` for custom tokens — use CSS variables in globals.css

---

## FEAT Decomposition

This work splits cleanly into 5 sequential features:

| FEAT | Description | Depends on |
|------|-------------|-----------|
| FEAT-001 | Project scaffold, deps, Shadcn, cn(), globals.css | — |
| FEAT-002 | SQL migrations, TypeScript DB types, Supabase clients, middleware | FEAT-001 |
| FEAT-003 | App shell: login page, layout, Sidebar, Header, DashboardShell | FEAT-001, FEAT-002 |
| FEAT-004 | Dashboard, Services CRUD, Settings | FEAT-001, FEAT-002, FEAT-003 |
| FEAT-005 | Providers, root layout, full tsc + build, progress.md | all |

Full step details are in the FEAT JSON files. The plan items below mirror that structure.

---

## Implementation Plan

- [ ] 1. **Bootstrap Next.js project and install all dependencies**
      Run `npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --no-git` (answer No to Turbopack). Add `"noUncheckedIndexedAccess": true` to tsconfig.json. Install: `npm install @supabase/supabase-js @supabase/ssr @tanstack/react-query @tanstack/react-query-devtools react-hook-form @hookform/resolvers zod lucide-react date-fns clsx tailwind-merge`. Run `npx shadcn@latest init` (Default style, Default base color, Yes to CSS variables). Install Shadcn components: `npx shadcn@latest add button card badge avatar separator skeleton tooltip dropdown-menu dialog alert-dialog sheet sidebar navigation-menu input label textarea select form table tabs progress`.
      Files: `package.json`, `tsconfig.json`, `src/app/globals.css`, `src/lib/utils.ts`, `src/components/ui/*`, `src/app/page.tsx` (root redirect)
      Verify: `npx tsc --noEmit`

- [ ] 2. **Create Supabase SQL migrations (5 files)**
      See FEAT-002 steps 1–6 for complete SQL content.
      - `001_extensions_and_enums.sql`: extensions (uuid-ossp, pgcrypto, pg_trgm, unaccent, pgmq) + all 21 enum types
      - `002_core_tables.sql`: handle_updated_at(), handle_new_user() trigger, profiles, services, ai_knowledge, integration_settings tables
      - `003_businesses_and_leads.sql`: businesses, business_sources, website_analyses, lead_scores, lead_notes, contact_permissions, activities (without proposal FK), suppression_list
      - `004_conversations_and_proposals.sql`: search_jobs, conversations, messages, ai_interactions, sales_proposals, ALTER TABLE activities ADD COLUMN related_proposal_id FK
      - `005_functions_and_triggers.sql`: normalize_phone(), phone trigger, pgmq.create() for all 5 queues
      Files: `supabase/migrations/001_*.sql` through `005_*.sql`
      Verify: Files exist and are valid SQL (no TypeScript check needed here)

- [ ] 3. **Create TypeScript database types and Supabase client files**
      Hand-author `src/types/database.ts` from docs/database-schema.md (all 17 tables, all enum union types). Create `src/types/index.ts` re-exporting convenience aliases. Create `src/lib/supabase/client.ts` (createBrowserClient). Create `src/lib/supabase/server.ts` (async createServerClient with getAll/setAll cookies). Create `src/middleware.ts` (updateSession pattern, redirect logic).
      Files: `src/types/database.ts`, `src/types/index.ts`, `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, `src/middleware.ts`
      Verify: `npx tsc --noEmit`

- [ ] 4. **Build the application shell**
      - `src/app/(auth)/login/page.tsx` — 'use client', email+password form, magic link, Supabase signInWithPassword, redirect to /dashboard
      - `src/app/(auth)/login/loading.tsx` and `error.tsx`
      - `src/components/layout/sidebar.tsx` — 'use client', 8 nav links with Lucide icons, active state via usePathname, logout button, mobile Sheet
      - `src/components/layout/header.tsx` — user avatar, notification bell, search placeholder
      - `src/components/layout/dashboard-shell.tsx` — main content wrapper
      - `src/app/(dashboard)/layout.tsx` — Server Component, fetches user + profile, composes Sidebar + Header + DashboardShell
      - `loading.tsx` and `error.tsx` for all dashboard routes
      Files: all files listed above
      Verify: `npx tsc --noEmit`

- [ ] 5. **Implement Dashboard, Services module, and Settings**
      - `src/lib/validations/services.ts` — Zod schema matching actual DB columns
      - `src/modules/services/actions.ts` — 'use server', 5 Server Actions (getServices, getService, createService, updateService, deleteService soft-delete)
      - `src/modules/settings/actions.ts` — 'use server', updateProfile Server Action
      - `src/components/services/service-card.tsx` — display card with ServiceCardActions client island
      - `src/components/services/service-form.tsx` — 'use client', RHF + Zod
      - `src/components/dashboard/metric-card.tsx` — reusable card with loading skeleton + empty state
      - `src/app/(dashboard)/dashboard/page.tsx` — Server Component, 9 metric cards from real Supabase queries, empty states
      - `src/app/(dashboard)/services/page.tsx` — grid with empty state + 'Novo serviço' button
      - `src/app/(dashboard)/services/new/page.tsx`
      - `src/app/(dashboard)/services/[id]/page.tsx` — await params (Next.js 15)
      - `src/app/(dashboard)/services/[id]/edit/page.tsx`
      - `src/app/(dashboard)/settings/page.tsx` — Profile + Integrations (read-only, no key inputs) + WhatsApp mode sections
      Files: all listed above
      Verify: `npx tsc --noEmit`

- [ ] 6. **TanStack Query providers, root layout, final verification, and commit**
      - `src/app/providers.tsx` — 'use client', QueryClientProvider (useState pattern), ReactQueryDevtools (dev only), Supabase auth state listener
      - Update `src/app/layout.tsx` to wrap with Providers, set `lang="pt-BR"`
      - Audit all files: remove unnecessary 'use client', fix all `any` types, verify no NEXT_PUBLIC_ secrets
      - Confirm every route has loading.tsx + error.tsx
      - Create `.env.local` with placeholder public vars so build resolves env vars
      - `npx tsc --noEmit` — must exit 0
      - `npm run build` — must pass
      - Update `docs/progress.md` to mark Sprint 1 ✅ Concluído
      - `git add -A && git commit -m "feat: Sprint 1 — Fundação"`
      Files: `src/app/providers.tsx`, `src/app/layout.tsx`, `docs/progress.md`, `.env.local`
      Verify: `npx tsc --noEmit && npm run build`

---

## Critical Gotchas

1. **Next.js 15 async params**: Route params are now `Promise<{ id: string }>`. Always `const { id } = await params` before using. Missing await is the #1 TS error source.

2. **@supabase/ssr getAll/setAll**: The old `get/set/remove` cookie API is deprecated in ssr@0.5+. Use only `getAll()` and `setAll()` in both client and middleware.

3. **Tailwind v4 config**: There is no `tailwind.config.ts` for custom tokens. All custom design tokens go in globals.css as CSS variables. Shadcn components reference CSS variables directly (e.g. `hsl(var(--primary))`). Do not add a tailwind.config.ts for theming.

4. **pgmq extension**: pgmq may not be enabled by default in the Supabase project. The migration file should include a comment instructing the user to enable it in the Supabase Dashboard under Database > Extensions before running migrations.

5. **Services table schema**: The DB `services` table has only: id, user_id, name, description, category, base_price, price_type, is_active, created_at, updated_at. The richer UI fields from the task spec (features[], differentials[], estimated_days_min/max, display_order) do NOT exist in the DB schema. The service form must only expose DB-mapped fields.

6. **Server Actions security**: Never trust user ID from the client. Always call `supabase.auth.getUser()` inside the Server Action body to get the authenticated user's ID.

7. **Build-time env vars**: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` must exist in `.env.local` for the build to succeed. Use placeholder values (non-secret public vars).
