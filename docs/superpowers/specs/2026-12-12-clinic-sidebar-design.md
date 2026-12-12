# Clinic dashboard sidebar — design

Date: 2026-12-12 · Size: small change

## Intent

The real clinic dashboard (`/app/[clinic]`, backed by `src/modules` + Postgres/RLS) gets a new sidebar with the
13 sections the clinic owner asked for, in their order, in the look of the sign-in pages and `/workspace`
(Readex Pro, Care colour tokens). Only the sidebar is built now; each page is designed and built separately later.

## Goals

- 13 items, in this order, each with an icon beside its label:
  1. الصفحة الرئيسية (home) · 2. لوحة التحكم (dashboard) · 3. إدارة المواعيد · 4. إدارة المرضى ·
  5. الأطباء والموظفون · 6. الفروع · 7. الموقع الإلكتروني · 8. الخدمات · 9. التحليلات · 10. الشؤون المالية ·
  11. ساعات العمل · 12. الإشعارات · 13. الإعدادات
- Each item is shown only to members whose permissions allow it (table below).
- The open section is highlighted.
- Works on phones: the sidebar becomes a drawer opened from a menu button.
- No link leads to a 404: sections without a page yet open a "coming soon" page in the same design.

## Non-goals

- The content of any page (home, dashboard, analytics, …). Each comes later, one at a time.
- Sub-sections / expandable groups (those are page details).
- Any change to `/workspace` or its components, to `src/modules`, to server actions, or to permissions.

## Anti-goals

- Changing what a role may see or do. The sidebar only hides links; the backend checks stay the source of truth.
- Breaking existing redirects to `/app/{slug}` (onboarding done, invitation accepted, clinic chooser) or the e2e tests.

## Approaches (picked: A)

- **A. New sidebar written for the real layout** — picked. Follows the owner's order exactly, leaves `/workspace`
  untouched, each page can be built independently.
- B. Reuse the `/workspace` nav components — rejected: tied to sample data, fake roles and `/workspace` links;
  adapting them risks breaking `/workspace`, and their sub-sections are page details not wanted yet.
- C. Like A but grouped under headings — rejected: the grouping would be ours, the owner's list has none.

## Items, links, visibility

| # | Label (ar) | Link (`/app/{slug}…`) | Icon (lucide) | Shown when | Page today |
|---|---|---|---|---|---|
| 1 | الصفحة الرئيسية | `` | `House` | everyone | exists (current overview, unchanged) |
| 2 | لوحة التحكم | `/dashboard` | `LayoutDashboard` | everyone | **new placeholder** |
| 3 | إدارة المواعيد | `/appointments` | `CalendarCheck2` | `appointments.read` | exists |
| 4 | إدارة المرضى | `/patients` | `Users` | `patients.read` | exists |
| 5 | الأطباء والموظفون | `/doctors` (also active on `/staff`) | `Stethoscope` | `doctors.manage` or `staff.invite` | exists (two pages) |
| 6 | الفروع | `/branches` | `MapPin` | `branches.manage` | exists |
| 7 | الموقع الإلكتروني | `/website` (also active on `/domains`) | `Globe` | `website.edit` | exists |
| 8 | الخدمات | `/services` | `ClipboardList` | `services.manage` | exists |
| 9 | التحليلات | `/analytics` | `ChartNoAxesColumn` | `settings.manage` | **new placeholder** |
| 10 | الشؤون المالية | `/billing` | `Wallet` | `billing.manage` | exists |
| 11 | ساعات العمل | `/hours` | `Clock` | `branches.manage` | **new placeholder** (hours stay editable in الفروع meanwhile) |
| 12 | الإشعارات | `/notifications` | `BellRing` | everyone | **new placeholder** |
| 13 | الإعدادات | `/settings` (also active on `/audit`) | `Settings` | `settings.manage` | exists |

Item 5 for a member with `staff.invite` but not `doctors.manage` links to `/staff` instead.

Removed from the list but still reachable: النطاقات (`/domains`, under the website item) and سجل التدقيق
(`/audit`, under settings). Their pages keep working by URL; linking them from inside those pages is left to
when those pages are rebuilt. The "إدارة المنصة" link stays for platform admins only, at the bottom.

## Look

- Same as the restyled sidebar of 2026-12-05: `bg-paper`, `border-line`, logo + "Clinicsy", clinic name chip,
  active item `bg-sky text-ink font-medium`, others `text-muted hover:bg-sky/50`, rounded-xl rows.
- Icon `size-5` at the start of each row (left in LTR, right in RTL), `text-primary` when active.
- Bottom block unchanged: user · role, account security, language buttons, sign out.
- Under `lg`: a top bar with logo, clinic name and a menu button; the sidebar opens as a drawer over the page,
  closes on link click, Escape or backdrop click.
- Placeholder page: title of the section, one line "قريباً" text, same card style as the overview.

## Text

New translation keys for the sidebar labels and the placeholder (ar/de/en) instead of renaming the existing
`nav.*` keys, because other pages use those as their titles.

## Left to the builder

- File split (nav config + client nav component + placeholder component), drawer implementation details.
- German/English wording of the new labels.
- Keep `data-testid`s and `aria-current` on links; run typecheck and the e2e journey.
