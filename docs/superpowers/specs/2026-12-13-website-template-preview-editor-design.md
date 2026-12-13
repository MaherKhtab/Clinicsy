# Website templates: preview + live editor — design

Date: 2026-12-13 · Size: project (medium)

## Intent

The people building a clinic's website are the clinic owner or a staff member — not technical. Today the
templates page (`/app/[clinic]/website/themes`) shows three colour cards and an "apply" button that overwrites the
draft blindly, and the editor (`/website/editor`) is a bare stack of fields with no preview and no explanation of
what each section is. They want to **see** a template before using it, **edit it by hand**, and understand each
section while they edit.

## Goals

1. **Preview a template before applying it.** Each template card gets a "معاينة" button that opens a full-page
   preview of that template rendered with the clinic's real data (name, services, doctors, branches, hours) — without
   touching the draft. From the preview: "استخدم هذا القالب" (apply) or back.
2. **Apply → edit.** Applying a template (from the card or the preview) applies it to the draft as today, then sends
   the user straight to the editor.
3. **Live editor: fields on one side, live preview on the other.** Every keystroke updates the preview immediately
   (client-side, no save needed). The preview is the same renderer visitors see (`ClinicSite`) fed with the
   in-memory draft + the clinic's live catalogue.
4. **Clear, detailed sections.** Each section card in the editor shows: an icon, its plain-language name, one sentence
   saying what it is and where it shows ("أول شي بيشوفه المريض لما يفتح الموقع…"), and, for sections whose content
   comes from elsewhere (services, doctors, hours, contact), a note + link saying where that content is managed.
   Fields get helpful placeholders. Sections are collapsible; one open at a time keeps the column short.
5. **Click-to-locate.** Clicking a section in the preview opens/scrolls to its card in the editor; the section being
   edited is outlined in the preview.
6. Works in ar / de / en (the three website locales); RTL-correct.
7. Phones: editor and preview become two tabs ("تعديل" / "معاينة") instead of side by side.

## Non-goals

- Editing text directly inside the preview (WYSIWYG). Possible later on top of this.
- New section types, image upload, custom colours, new templates.
- Changing publish / versions behaviour or permissions.
- Website locales beyond ar/de/en (template copy stays in those three).

## Anti-goals

- The public site (`/site/[slug]`) must render exactly as before — the preview reuses the renderer, it must not fork
  or change visitor-facing output.
- Previewing a template must never modify the draft.
- No free HTML; all content still goes through the existing zod schemas.

## Constraints (from the code)

- `ClinicSite` (`src/components/site/clinic-site.tsx`) renders a `PublicSite` = `{ clinic, snapshot, catalogue }` and
  has no server-only imports, so it can render inside a client component.
- `getPublicSite(clinicId, { preview: ctx })` already builds a snapshot from the **draft** and loads the catalogue.
- `applyTemplate` overwrites `templateKey`, `theme` and the home page's `draftSections`.
- The editor (`src/components/website-editor.tsx`) holds the whole draft in client state and saves it as JSON.

## Approaches considered

1. **Two-column editor: fields + live preview** — *picked.* Clear and safe for non-technical users; reuses the
   existing editor state and the visitor renderer. Cost: on phones it becomes tabs.
2. Inline (WYSIWYG) editing on the preview — most intuitive, but means rewriting the renderer as editable, handling
   three locales and FAQ/testimonial lists inline, and risks the public site. Too big now; can be added later.
3. Preview only on the templates page, explanations added to the current editor — fastest, but doesn't give "see it
   while I edit", which is the core of the request.

## Design

- **Catalogue loader.** Split the catalogue part of `getPublicSite` into a reusable function so the editor and the
  template preview can get `{ clinic, catalogue }` without a snapshot.
- **Template preview page** `website/themes/[template]` (permission `website.edit`): builds a snapshot from the
  template (`theme`, `sections`, the draft's `enabledLocales` / `defaultLocale`) and renders `ClinicSite` inside a
  framed "browser" area with a bar: template name, back, "استخدم هذا القالب" (confirm, since it replaces the draft).
  Links inside the preview are inert.
- **Apply redirect.** `applyTemplateAction` redirects to `website/editor` on success.
- **Editor layout.** `WebsiteEditor` gains a preview pane: `ClinicSite` rendered from `{ clinic, catalogue,
  snapshot: draft }` in the locale being edited. Container-query layout: ≥ ~64rem two columns (editor ~26rem,
  preview fills, sticky); below that, tabs. The versions panel moves below the editor (or into a collapsible) to free
  width.
- **Section metadata.** One table per section type: icon, description key, "managed elsewhere" link target
  (services → `/services`, doctors → `/doctors`, hours → working hours, contact → settings/branches). Strings in the
  three dictionaries.
- **Preview ↔ editor linking.** `ClinicSite` gets an optional, preview-only `onSectionClick` / `activeSectionId`
  (wraps each section; no effect when absent, so the public site is unchanged).
- **Tests.** Unit: section metadata covers every `SECTION_TYPES` entry and every key exists in ar/de/en; template
  snapshot builder doesn't touch the draft. Existing website tests keep passing.

## Left to the builder

- Exact visual styling (follow existing Care tokens / `Panel` look of the website hub).
- Whether the preview pane is scaled (zoom) or full width with scroll.
- Copy of each section description (plain, short; Arabic in the user's register).
