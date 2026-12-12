# Clinic Home + Site-Lock UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Welcome home page with site-status bar and two task cards; site-lock password card and visitor "closed" page as UI only.

**Architecture:** Pure rules (`home.ts`: status from subscription + publish state; WhatsApp link) are unit-tested. Server pages read existing data and render Care-styled components. Backend for the lock is out of scope.

**Tech Stack:** Next.js App Router, Tailwind v4 Care tokens, lucide-react, vitest, Playwright (Edge) for screenshots.

**Spec:** `docs/superpowers/specs/2026-12-12-clinic-home-design.md`

## Global Constraints

- Arabic copy as the owner wrote it: "تم قفل الموقع", "الموقع مفتوح", "تفعيل", "هل لديك أسئلة؟", "أنشئ موقع عيادتك", "احجز عنوان ويب لعيادتك", "الموقع مغلق حالياً", "سيفتح قريباً", "كلمة سر قفل أو تفعيل الموقع".
- New keys under `home.*` and `lock.*` in en/de/ar.
- No `src/modules` / migration / `/site` changes. Disabled controls must say "قيد التجهيز".
- No commits unless the user asks.

## Review Focus

- Trialing clinic with a published site must still show red + "تفعيل" (trial does not count).
- Member without `billing.manage` (doctor, receptionist) sees the status but no "تفعيل" button.
- Empty WhatsApp number: button disabled, never an `https://wa.me/` link without a number.
- `?welcome=1` notice and onboarding banner still render (e2e expects the redirect to `/app/{slug}?welcome=1`).
- RTL: dot + text on the right, question + WhatsApp on the left.

---

### Task 1: Home rules

**Files:** Create `src/app/app/[clinic]/(shell)/home.ts`; Test `tests/unit/clinic-home.test.ts`

**Interfaces — Produces:**
- `type SiteStatus = "unpaid" | "locked" | "open"`
- `siteStatus(ent: { usable: boolean; status: string }, published: boolean): SiteStatus` — not (`usable` and status ≠ `"trialing"`) → `"unpaid"`; else `published ? "open" : "locked"`.
- `WHATSAPP_NUMBER: string` (= `""`), `whatsappHref(number: string): string | null` — digits only (strip `+`, spaces, dashes); `null` when no digits; else `https://wa.me/<digits>`.

- [ ] Step 1: tests — trialing+published → "unpaid"; canceled → "unpaid"; active+published → "open"; active+unpublished → "locked"; past_due usable → follows publish; `whatsappHref("")` null; `whatsappHref("+49 30-219 284")` → `https://wa.me/4930219284`.
- [ ] Step 2: `npx vitest run tests/unit/clinic-home.test.ts` → FAIL (module missing).
- [ ] Step 3: implement `home.ts`.
- [ ] Step 4: same command → PASS.

### Task 2: Home page

**Files:** Modify `src/lib/i18n/dictionaries.ts` (home.* keys); Rewrite `src/app/app/[clinic]/(shell)/page.tsx`; Create `src/app/app/[clinic]/(shell)/home-art.tsx` (two illustrations).

**Interfaces — Consumes:** `siteStatus`, `whatsappHref`, `WHATSAPP_NUMBER` (Task 1).

- [ ] Step 1: add keys (ar exact from Global Constraints; plus `home.welcome` "أهلاً {name}", `home.lead`, `home.site.text`, `home.site.cta` "إنشاء الموقع", `home.domain.text`, `home.domain.cta` "إعداد النطاق", `home.publish` "نشر الموقع", `home.whatsapp` "واتساب", `home.whatsappSoon`).
- [ ] Step 2: page — status bar (`bg-paper border-line rounded-2xl`, dot `bg-bad-ink`/`bg-good-ink`, button per spec rules), welcome h1 + lead, kept `?welcome=1` notice + onboarding banner, card grid (`md:grid-cols-2`, each: art box `bg-ground rounded-xl`, title, text, `cta("quiet")` button bottom-end).
- [ ] Step 3: `npx tsc --noEmit` → 0; `npx vitest run tests/unit/i18n.test.ts tests/unit/clinic-home.test.ts` → PASS.

### Task 3: Lock card + visitor page (UI only)

**Files:** Create `src/app/app/[clinic]/(shell)/website/lock-card.tsx` (client), `src/components/site-closed.tsx`, `src/app/app/[clinic]/(shell)/website/locked-preview/page.tsx`; Modify `src/app/app/[clinic]/(shell)/website/page.tsx` (render card first); dictionaries (`lock.*`).

**Interfaces — Produces:** `SiteClosed({ clinicName, texts }: { clinicName: string; texts: { title; soon; owner; password; enter; preparing } })` — pure presentational, reusable by the future `/site` gate; `LockCard({ status, texts, previewHref })`.

- [ ] Step 1: keys `lock.title` "كلمة سر قفل أو تفعيل الموقع", `lock.password`, `lock.save`, `lock.lock`, `lock.activate`, `lock.preparing` "قيد التجهيز — سيتم ربط هذه الميزة قريباً", `lock.preview`, `lock.closedTitle` "الموقع مغلق حالياً", `lock.closedSoon` "سيفتح قريباً", `lock.owner`, `lock.enter`.
- [ ] Step 2: LockCard — status dot, password input (type password, show/hide), save + lock/activate buttons `disabled`, `lock.preparing` note, preview link.
- [ ] Step 3: SiteClosed + preview page (guard `website.edit`).
- [ ] Step 4: `npx tsc --noEmit` → 0; full `npx vitest run tests/unit` → all PASS.
- [ ] Step 5: screenshots (Edge script, demo owner): `/app/demo` desktop + phone, `/app/demo/website`, `/app/demo/website/locked-preview`. Expected: red dot "تم قفل الموقع" + "تفعيل" (demo clinic is trialing), two cards, disabled lock card, closed page.
- [ ] Step 6: `PW_CHANNEL=msedge npx playwright test tests/e2e/mvp-journey.spec.ts` → 4 passed.
