# Clinic Dashboard Sidebar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the sidebar of `/app/[clinic]` with the owner's 13 sections, each with an icon, filtered by permission, with a phone drawer and "coming soon" pages for sections that have no page yet.

**Architecture:** A pure config module (`nav.ts`) holds the 13 items (id, path, icon, permission rule, extra active paths) and two pure functions, unit-tested. The server layout computes the visible item ids from `ctx.permissions` and passes ids + translated labels to a client component that renders icons, highlights the open section and runs the drawer. Four new routes render one shared placeholder.

**Tech Stack:** Next.js App Router (server + client components), Tailwind v4 with the Care tokens from `src/styles/care.css`, lucide-react, vitest, Playwright (Edge channel for screenshots).

**Spec:** `docs/superpowers/specs/2026-12-12-clinic-sidebar-design.md`

## Global Constraints

- Order and labels exactly as in the spec table (1 الصفحة الرئيسية … 13 الإعدادات).
- Icons (lucide): House, LayoutDashboard, CalendarCheck2, Users, Stethoscope, MapPin, Globe, ClipboardList, ChartNoAxesColumn, Wallet, Clock, BellRing, Settings.
- Look: Care tokens only (`bg-paper`, `bg-ground`, `bg-sky`, `border-line`, `text-ink`, `text-muted`, `text-primary`), no `.care` marker, no slate/teal classes.
- Do not touch `src/modules`, `src/app/app/[clinic]/actions.ts`, `_page.ts`, `/workspace`, or existing `nav.*` keys.
- New dictionary keys go under `side.*`, in `en`, `de` and `ar`.
- No git commits unless the user asks.

## Review Focus

- Member with `staff.invite` but not `doctors.manage`: item 5 must link to `/staff`, not `/doctors` (a 403 page otherwise).
- Home (`""`) must be active only on exactly `/app/{slug}`, never on every sub-page.
- `/app/{slug}/domains`, `/staff`, `/audit` must highlight Website, Doctors & staff, Settings respectively.
- Drawer on phones: closes after navigating, on Escape and on backdrop click; page behind does not scroll while open.
- RTL: icon sits before the label (right side in Arabic) and the drawer slides in from the start edge.

---

### Task 1: Sidebar config and rules

**Files:**
- Create: `src/app/app/[clinic]/(shell)/nav.ts`
- Test: `tests/unit/clinic-sidebar.test.ts`

**Interfaces:**
- Produces:
  - `type SidebarId = "home" | "dashboard" | "appointments" | "patients" | "team" | "branches" | "website" | "services" | "analytics" | "finance" | "hours" | "notifications" | "settings"`
  - `SIDEBAR: readonly { id: SidebarId; path: string; icon: LucideIcon; also?: readonly string[] }[]` — paths relative to `/app/{slug}` (`""`, `"/dashboard"`, `"/appointments"`, `"/patients"`, `"/doctors"` also `["/staff"]`, `"/branches"`, `"/website"` also `["/domains"]`, `"/services"`, `"/analytics"`, `"/billing"`, `"/hours"`, `"/notifications"`, `"/settings"` also `["/audit"]`).
  - `visibleItems(perms: ReadonlySet<Permission>): { id: SidebarId; path: string }[]` — in SIDEBAR order; applies the "Shown when" column of the spec; `team` path becomes `"/staff"` when only `staff.invite` is held.
  - `isActive(item: { id: SidebarId; path: string }, pathname: string, base: string): boolean` — `home` exact match only; others match `base+path`, `base+path+"/…"`, and the same for each `also` path.

- [ ] **Step 1: Write the failing tests** in `tests/unit/clinic-sidebar.test.ts`:
  - `owner sees all 13 in order`: `visibleItems(new Set(PERMISSIONS)).map(i => i.id)` equals the 13 ids in spec order.
  - `doctor-like member`: perms `{"appointments.read","patients.read"}` → `["home","dashboard","appointments","patients","notifications"]`.
  - `staff.invite only → team links to /staff`: perms `{"staff.invite"}` → item `team` has path `"/staff"`.
  - `home active only on exact base`: `isActive(home, "/app/x", "/app/x")` true; `isActive(home, "/app/x/patients", "/app/x")` false.
  - `also paths`: `/app/x/domains` → website active; `/app/x/staff/abc` → team active; `/app/x/audit` → settings active; `/app/x/doctorsX` → team NOT active.

- [ ] **Step 2: Run** `npx vitest run tests/unit/clinic-sidebar.test.ts` — expected: FAIL (module not found).

- [ ] **Step 3: Implement `nav.ts`** with the interfaces above. No `server-only` / React imports besides lucide icons, so the client component can import it.

- [ ] **Step 4: Run** `npx vitest run tests/unit/clinic-sidebar.test.ts` — expected: all PASS.

### Task 2: Labels and placeholder pages

**Files:**
- Modify: `src/lib/i18n/dictionaries.ts` (en block near line 8, de near 195, ar near 379)
- Create: `src/app/app/[clinic]/(shell)/coming-soon.tsx`
- Create: `src/app/app/[clinic]/(shell)/{dashboard,analytics,hours,notifications}/page.tsx`

**Interfaces:**
- Consumes: `SidebarId` (Task 1), `pageContext` from `@/app/app/[clinic]/_page`.
- Produces: keys `side.<SidebarId>` for all 13 ids, `side.menu` (menu button label), `side.soon` (placeholder line); `ComingSoon({ title }: { title: string })` server component.

- [ ] **Step 1: Add keys.** Arabic values exactly: home الصفحة الرئيسية, dashboard لوحة التحكم, appointments إدارة المواعيد, patients إدارة المرضى, team الأطباء والموظفون, branches الفروع, website الموقع الإلكتروني, services الخدمات, analytics التحليلات, finance الشؤون المالية, hours ساعات العمل, notifications الإشعارات, settings الإعدادات, menu القائمة, soon قريباً — هذه الصفحة قيد التجهيز. English/German: builder's wording.
- [ ] **Step 2: Implement `ComingSoon`**: `h1` title (text-3xl font-semibold) + a `bg-paper border-line rounded-2xl` card with `side.soon` text in `text-muted`.
- [ ] **Step 3: Four pages**, each: `const { t } = await pageContext(params); return <ComingSoon title={t("side.<id>")} />`.
- [ ] **Step 4: Run** `npx tsc --noEmit` (fails if a dictionary misses a key) and `npx vitest run tests/unit/i18n.test.ts` — expected: exit 0 / PASS.

### Task 3: Sidebar component, layout and drawer

**Files:**
- Create: `src/app/app/[clinic]/(shell)/sidebar-nav.tsx` (client)
- Modify: `src/app/app/[clinic]/(shell)/layout.tsx` (replace `NAV` and the `<nav>`; keep logo, clinic chip, bottom block, verify banner, suspended notice)
- Delete: `src/app/app/[clinic]/(shell)/nav-link.tsx` (replaced)

**Interfaces:**
- Consumes: `visibleItems`, `isActive`, `SIDEBAR` (Task 1); `side.*` keys (Task 2).
- Produces: `SidebarFrame({ base, items, labels, menuLabel, top, bottom, children })` client component — `items: { id: SidebarId; path: string }[]`, `labels: Record<SidebarId, string>`, `top`/`bottom`: server-rendered ReactNodes (logo + clinic chip / user block), `children`: the `<main>` content.

- [ ] **Step 1: Implement `SidebarFrame`.** Desktop (`lg+`): fixed-width `w-64` aside as today. Below `lg`: a top bar (logo, clinic name, menu button with `aria-expanded`, `aria-controls`); the aside becomes a drawer from the start edge with a backdrop; close on link click, Escape, backdrop; lock body scroll while open. Each link: icon `size-5` before the label, `aria-current="page"` when `isActive`, active `bg-sky text-ink font-medium` + icon `text-primary`, else `text-muted hover:bg-sky/50 hover:text-ink`.
- [ ] **Step 2: Wire the layout**: `items = visibleItems(ctx.permissions)`, `labels` from `t("side.<id>")`; keep the platform-admin link inside `bottom` (or just above it) for `user.isPlatformAdmin`.
- [ ] **Step 3: Run** `npx tsc --noEmit` and `npx vitest run tests/unit/clinic-sidebar.test.ts` — expected: exit 0 / PASS.
- [ ] **Step 4: Visual check** with the Edge Playwright script (login `demo@clinicsy.test` / `Demo-Password-1`): screenshot `/app/demo` at 1440×900 and 390×844 with the drawer open, plus `/app/demo/dashboard`. Expected: 13 items with icons, Home highlighted, drawer covers the page on phone, placeholder shows "قريباً".
- [ ] **Step 5: Run** `npx playwright test tests/e2e/mvp-journey.spec.ts` — expected: PASS (or, if it fails for reasons unrelated to the sidebar, report the failure output to the user).
