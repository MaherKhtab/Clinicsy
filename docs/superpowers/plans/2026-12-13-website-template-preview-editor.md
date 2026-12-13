# Website templates: preview + live editor — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a non-technical clinic owner/staff preview a website template with real clinic data before applying it, then edit the draft in a two-column editor whose live preview updates on every keystroke, with each section explained in plain language.

**Architecture:** Reuse the visitor renderer `ClinicSite` as the preview everywhere (it has no server-only imports). The server loads `{ clinic, catalogue }` once via a new `getSiteCatalogue(ctx)`; the client editor combines it with the in-memory draft into a `PublicSite`. Template preview is a server page building a snapshot from the template without touching the draft.

**Tech Stack:** Next.js App Router (server components + server actions), React client components, Tailwind (container queries), drizzle + PGlite, vitest (node env), lucide-react icons.

**Spec:** `docs/superpowers/specs/2026-12-13-website-template-preview-editor-design.md`

## Global Constraints

- The public site (`/site/[slug]`) renders byte-for-byte as before: every new `ClinicSite` prop is optional and inert when absent.
- Previewing a template never writes to the DB.
- All new UI strings go in `src/lib/i18n/dictionaries.ts` for `en`, `de`, `ar` (tsc enforces `de`/`ar` match `en`).
- Website locales stay `ar | de | en`; editor content is RTL when editing `ar`.
- Permission for every new page/action: `website.edit` (publish still `website.publish`).
- Follow the website hub look: Care tokens (`bg-paper`, `text-muted`, `bg-sky`, `text-primary`, `rounded-[20px]`), `Panel` / `button()` helpers from `src/features/clinic-website/ui.tsx` and `@/components/ui`.
- Do not commit; the user commits themselves. Never force-kill the dev server (PGlite on `.data/dev`) — ask the user to Ctrl+C.

## Review Focus

1. **Clinic with no services/doctors/branches** → preview still renders (empty lists), no crash. Test in Task 1 (catalogue of a bare clinic) and Task 2 (render with empty catalogue).
2. **Editing a locale the draft's `defaultLocale` doesn't fill** → preview falls back to default-locale text like the public site (`pickLocale`), never blank-crashes. Covered by passing `locale` + snapshot `defaultLocale` unchanged in Task 4; checked manually in Task 6.
3. **Unknown template key in the preview URL** (`/website/themes/xyz`) → 404, not the silent fallback `getTemplate` does. Test in Task 1 (`findTemplate("xyz")` is `undefined`).
4. **Clicking links inside the preview** (book button, language switcher) → nothing navigates. Test in Task 2 (interactive render marks links inert).
5. **Hidden sections (`visible: false`)** → not shown in preview (same as public), but still listed and editable in the editor. Checked manually in Task 6.

---

### Task 1: Data — catalogue loader and template snapshot

**Files:**
- Modify: `src/modules/website/service.ts` (split the catalogue part out of `getPublicSite`, lines ~130-167)
- Modify: `src/modules/website/templates.ts` (add `findTemplate`, `templateSnapshot`)
- Test: `tests/unit/website-preview.test.ts` (new), `tests/integration/billing-website-worker.test.ts` (add one case)

**Interfaces:**
- Produces:
  - `type SiteBase = { clinic: PublicSite["clinic"]; catalogue: NonNullable<PublicSite["catalogue"]> }` exported from `service.ts`
  - `getSiteCatalogue(ctx: ClinicContext): Promise<SiteBase>` — asserts `website.edit`, works regardless of publish state.
  - `findTemplate(key: string): WebsiteTemplate | undefined`
  - `templateSnapshot(tpl: WebsiteTemplate, draft: WebsiteDraft): WebsiteSnapshot` — `theme`/`sections` from a deep clone of the template, `enabledLocales`/`defaultLocale` from the draft, `templateKey: tpl.key`, `versionNumber: 0`, `publishedAt: new Date(0).toISOString()`.
  - `draftSnapshot(draft: WebsiteDraft, templateKey: string): WebsiteSnapshot` (same metadata; used by the editor in Task 4; put it in `templates.ts` next to `templateSnapshot`, no server imports).

- [ ] **Step 1: Write failing unit tests** in `tests/unit/website-preview.test.ts`:
  - `findTemplate("dental")?.key === "dental"`; `findTemplate("xyz")` is `undefined`.
  - `templateSnapshot(findTemplate("dermatology")!, draft)` where `draft = { theme: { preset: "slate", font: "sans" }, enabledLocales: ["de","en"], defaultLocale: "de", sections: [] }` → `theme` equals `{ preset: "rose", font: "serif" }`, `sections.length` equals the template's, `enabledLocales` `["de","en"]`, `defaultLocale` `"de"`, `templateKey` `"dermatology"`.
  - Draft is not mutated (`expect(draft).toEqual(structuredClone(original))`), and mutating the result's sections doesn't change `TEMPLATES`.
  - `draftSnapshot(draft, "dental")` keeps the draft's theme and sections.
- [ ] **Step 2:** `npx vitest run tests/unit/website-preview.test.ts` → FAIL (not exported).
- [ ] **Step 3:** Implement the three functions in `templates.ts`.
- [ ] **Step 4:** Add integration case in `billing-website-worker.test.ts` (same fixtures as the existing website describe): `getSiteCatalogue(ctx)` returns `clinic.name` of the fixture clinic and arrays for `services`, `doctors`, `branches`, `branchHours`; for a member without `website.edit` it throws. Run → FAIL.
- [ ] **Step 5:** In `service.ts` extract `loadCatalogue(tx: Tx, clinic: typeof clinics.$inferSelect)` returning `SiteBase`; `getPublicSite` uses it (output identical); add `getSiteCatalogue`.
- [ ] **Step 6:** `npx vitest run tests/unit/website-preview.test.ts tests/integration/billing-website-worker.test.ts` → PASS (existing website cases still pass).

### Task 2: `ClinicSite` preview hooks

**Files:**
- Modify: `src/components/site/clinic-site.tsx`
- Test: `tests/unit/website-preview.test.ts` (add describe; use `renderToStaticMarkup` from `react-dom/server` and `createElement` — the test file is `.ts`)

**Interfaces:**
- Produces: new optional prop on `ClinicSite`:
  `interactive?: { activeSectionId?: string; onSectionClick?: (id: string) => void }`
  When present: each rendered section wrapper gets `data-section-id={s.id}`, `cursor-pointer`, a hover outline, and `outline-2 outline-primary` when `id === activeSectionId`; a root `onClickCapture` cancels any `<a>` navigation (`e.preventDefault()`) and calls `onSectionClick` with the nearest `[data-section-id]`. When absent: markup unchanged.

- [ ] **Step 1: Failing tests:** build a `PublicSite` from `draftSnapshot` + an empty catalogue (`{ branches: [], services: [], doctors: [], branchHours: [] }`) and clinic stub.
  - Without `interactive`: markup contains no `data-section-id` and equals a snapshot string captured from the current component **before** Step 3 (capture it first by running the render once and storing in the test as `inline snapshot` — `toMatchInlineSnapshot()` written while the old code is in place).
  - With `interactive: { activeSectionId: "about" }`: markup contains `data-section-id="hero"` and `data-section-id="about"`, and the `about` wrapper carries the active class.
  - Section with `visible: false` produces no `data-section-id` for it.
- [ ] **Step 2:** Run → the inline snapshot test PASSES on old code, interactive tests FAIL.
- [ ] **Step 3:** Implement: wrap `renderSection(s)` output in a `div` only when `interactive` is set; mark the file `"use client"`-free (it stays a shared component; the click handler only exists when a client parent passes it).
- [ ] **Step 4:** Run → all PASS; `npm run typecheck` clean.

### Task 3: Section guide (metadata + copy)

**Files:**
- Create: `src/features/clinic-website/section-guide.ts`
- Modify: `src/lib/i18n/dictionaries.ts` (en, de, ar)
- Test: `tests/unit/clinic-website.test.ts` (add describe)

**Interfaces:**
- Produces:
  - `SECTION_GUIDE: Record<SectionType, { icon: LucideIcon; managedAt?: "/services" | "/doctors" | "/hours" | "/settings" }>` — hero `Sparkles`, about `Info`, services `ClipboardList` + `/services`, doctors `Stethoscope` + `/doctors`, hours `Clock` + `/hours`, booking `CalendarCheck2`, faq `CircleHelp`, testimonials `Quote`, contact `Phone` + `/settings`.
  - Dictionary keys per type: `web.guide.<type>` (one sentence: what it is + where it shows) and, for the four managed types, `web.guide.<type>.managed` ("هذا المحتوى بيتعدّل من صفحة …").
  - Editor UI keys: `web.tab.edit`, `web.tab.preview`, `web.previewTitle`, `web.clickToEdit`, `web.guide.open` (link text "افتح الصفحة"), placeholder keys `web.ph.<field>` for `title, subtitle, body, intro, ctaLabel, imageUrl, mapUrl, question, answer, quote, author`.
  - Template preview keys: `site.themes.preview` ("معاينة"), `site.themes.use` ("استخدم هذا القالب"), `site.themes.back` ("رجوع للقوالب"), `site.themes.previewNote` ("هذه معاينة ببيانات عيادتك، لن يتغير شيء حتى تضغط استخدم").
- Arabic copy in plain Levantine-leaning MSA like the existing `site.*` strings; short.

- [ ] **Step 1: Failing tests:** every `SECTION_TYPES` entry has a `SECTION_GUIDE` entry; for every locale in `DICTIONARIES`, every `web.guide.<type>` key and every `.managed` key for types with `managedAt` is a non-empty string.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Add the file and the strings in all three dictionaries.
- [ ] **Step 4:** `npx vitest run tests/unit/clinic-website.test.ts tests/unit/i18n.test.ts` → PASS; typecheck clean.

### Task 4: Live editor (two columns, guided sections, click-to-locate)

**Files:**
- Modify: `src/components/website-editor.tsx`
- Create: `src/components/website-editor-preview.tsx` (client; renders `ClinicSite` from props)
- Modify: `src/app/app/[clinic]/(shell)/website/[section]/page.tsx` (`case "editor"`)

**Interfaces:**
- Consumes: `getSiteCatalogue`, `SiteBase`, `draftSnapshot` (Task 1); `ClinicSite.interactive` (Task 2); `SECTION_GUIDE` + keys (Task 3).
- Produces: `WebsiteEditor` new required props
  `site: SiteBase`, `templateKey: string`,
  `guide: Record<SectionType, { desc: string; managed?: { text: string; href: string } }>` (page builds `href` as `${base}${managedAt}` only if the user `can` the matching permission: services→`services.manage`, doctors→`doctors.manage`, hours→`branches.manage`, contact→`settings.manage`),
  `placeholders: Record<string, string>`, and labels `tabEdit`, `tabPreview`, `previewTitle`, `clickToEdit`, `open`.
- `SitePreview({ site, locale, activeId, onPick })` in `website-editor-preview.tsx` (`"use client"`; `site: PublicSite`, `onPick?: (id: string) => void`) → framed `ClinicSite` with `basePath="#"`, `preview`, `interactive={{ activeSectionId: activeId, onSectionClick: onPick }}`. The editor passes `site={{ ...site, snapshot: draftSnapshot(draft, templateKey) }}`. Must be a client component because `ClinicSite`'s capture handler can't be attached from a server component.

Behaviour decided by the spec:
- Layout uses `@container`: ≥ `64rem` → grid `[26rem_minmax(0,1fr)]`, preview column `sticky top-4`, max height `calc(100vh-2rem)`, own scroll, framed like a browser (rounded, shadow, top bar with `previewTitle`). Below that → two tabs `tabEdit` / `tabPreview` (only one visible).
- Section cards are an accordion, one open at a time (`openId` state, default first section). Card header: guide icon in `bg-sky text-primary` tile, section name, `desc` under it, visible toggle, ↑ ↓, delete. `managed` → note + link `open`. Inputs get `placeholders[`web.ph.${key}`]`.
- `activeId` = `openId`; clicking a section in the preview sets `openId` and `scrollIntoView({ block: "start", behavior: "smooth" })` the card; on narrow layout also switches to the edit tab.
- Preview locale = `editLocale`.
- Existing save / publish / locales / theme controls keep working; the top toolbar stays sticky.
- Editor page: pass the new props; move the versions `Panel` below the editor (full width).

- [ ] **Step 1:** Implement `SitePreview` and the editor changes.
- [ ] **Step 2:** `npm run typecheck` → clean; `npx vitest run` → PASS (no regressions).
- [ ] **Step 3:** Manual check is in Task 6.

### Task 5: Template preview page + card buttons + apply → editor

**Files:**
- Create: `src/app/app/[clinic]/(shell)/website/themes/[template]/page.tsx`
- Modify: `src/features/clinic-website/sections.tsx` (`ThemesSection`)
- Modify: `src/app/app/[clinic]/actions.ts` (`applyTemplateAction`)

**Interfaces:**
- Consumes: `findTemplate`, `templateSnapshot`, `getSiteCatalogue`, `getEditorState`; `SitePreview` from Task 4 (no `onPick`, so links are inert and nothing is clickable-to-edit).
- `ThemesSection` gains `previewHref: (key: string) => string`; each card shows two buttons: `site.themes.preview` (link, quiet) and the existing apply form (primary).
- Preview page: `pageContext(params)`; no `website.edit` → `NoPermission`; `findTemplate` undefined → `notFound()`. Layout: breadcrumbs (website → themes → template name), a bar with `site.themes.previewNote`, back link, apply form (`confirm={t("site.themes.warn")}`, button `site.themes.use`), then `<SitePreview site={{ ...base, snapshot: templateSnapshot(tpl, draft) }} />` in the clinic's default draft locale.
- `applyTemplateAction`: after a successful apply, `redirect(`${base(slug)}/website/editor`)` (outside `runAction`, like the onboarding actions do with `if (res.ok) redirect(...)`).

- [ ] **Step 1:** Implement the page, the card buttons and the redirect.
- [ ] **Step 2:** `npm run typecheck` → clean; `npx vitest run` → PASS.

### Task 6: Verify in the running app

- [ ] **Step 1:** Ask the user whether the dev server is running (do not start a second one on `.data/dev`; never kill it). Open `http://localhost:3000/app/demo/website/themes` with playwright-cli.
- [ ] **Step 2:** Check: `/website/themes` still renders (the static `themes/` folder must not shadow `[section]`); each card has "معاينة"; preview page shows clinic name, real services/doctors; draft unchanged after viewing (editor still shows old content); `/website/themes/xyz` → 404.
- [ ] **Step 3:** Apply a template → lands on editor; type in hero title → preview updates instantly; click "من نحن" in preview → its card opens and is outlined; switch to German → preview switches; hide a section → disappears from preview; narrow viewport (≤ 900px) shows tabs.
- [ ] **Step 4:** Public site `/site/demo` looks unchanged. Screenshot editor (desktop + mobile) for the user.
- [ ] **Step 5:** Final `npx vitest run` and `npm run typecheck`, report results honestly; add any backend-less UI to the tracking memory list if introduced (none expected).
