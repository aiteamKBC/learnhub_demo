# The design system as it is today

A snapshot of what the app is built from, taken on 3 December 2026. Use it to see what exists
before you change it. Where this file and the code disagree, the code wins.

* Tokens: `frontend/src/index.css` (the only place colours, radii, shadows and motion are set).
* Components: `frontend/src/components/ui/`.
* Layouts: `frontend/src/components/layout/`.
* Page artwork: `frontend/src/components/art/backdrops.tsx`.
* The rules for spacing, type, layering, modals, motion and navigation: `frontend-rules.md` (a
  copy of `frontend/README.md`).
* **A live gallery** of every component and artwork in both themes: run the app and open
  `http://localhost:5173/design` (development only).

## How theming works

* Light is the default. Dark mode adds the class `dark` on `<html>`; every token is redefined
  under `.dark`.
* Tokens are CSS variables in `:root` and `.dark`, then exposed to Tailwind v4 through
  `@theme inline` (`bg-surface`, `text-muted`, `border-border`, `bg-primary-soft` and so on).
* Pages never use raw colour values. Change a token and the whole app follows, in both
  themes.
* The product is sold to other training providers, so the brand colour is a setting, not a
  constant. Keep every colour a token.

## Colour tokens

| Token (Tailwind name) | Light | Dark | Used for |
|---|---|---|---|
| `background` | `#f8f7fc` | `#0d0b16` | the page behind everything |
| `surface` | `#ffffff` | `#15121f` | cards, dialogs, menus |
| `surface-2` | `#f3f1fa` | `#1d1a2a` | hover rows, quiet panels |
| `border` | `#e6e3f0` | `#2a2639` | card and table lines |
| `border-strong` | `#d4cfe4` | `#3a354d` | inputs, stronger dividers |
| `text` | `#17142b` | `#eeedf5` | body text |
| `muted` (`--text-muted`) | `#635f7a` | `#a8a4bd` | secondary text |
| `subtle` (`--text-subtle`) | `#8e8aa3` | `#7d7993` | captions, meta |
| `primary` | `#7c3aed` | `#8b5cf6` | brand purple, main buttons, links |
| `primary-hover` | `#6d28d9` | `#9d74f8` | |
| `primary-soft` | `#f1ebfe` | `#2a1f4a` | selected rows, soft buttons |
| `primary-soft-text` | `#5b21b6` | `#c9b5fd` | text on `primary-soft` |
| `on-primary` | `#ffffff` | `#ffffff` | text on `primary` |
| `ring` | `#a78bfa` | `#8b5cf6` | focus rings |
| `nav` | `#17133a` | `#100d24` | the dark workspace sidebar |
| `nav-hover` | `#241f52` | `#1c1840` | |
| `nav-active` | `#7c3aed` | `#7c3aed` | the current menu item |
| `nav-text` | `#c9c5e6` | `#b3aed4` | |
| `nav-text-active` | `#ffffff` | `#ffffff` | |
| `success` / `success-soft` | `#15803d` / `#e8f7ee` | `#4ade80` / `#12301f` | |
| `warning` / `warning-soft` | `#b45309` / `#fdf3e2` | `#f5b553` / `#33260f` | |
| `danger` / `danger-soft` | `#c62828` / `#fdecec` | `#f87171` / `#3a1618` | |
| `info` / `info-soft` | `#1d4ed8` / `#e8effd` | `#7aa7ff` / `#152340` | |
| `chart-1` to `chart-5` | `#7c3aed` `#22a06b` `#e8a33d` `#e5484d` `#3e8ef7` | `#9d74f8` `#3ccf8e` `#f2b75b` `#f2696d` `#6aa8ff` | charts, in this order |

## Shape, depth and type

| | Values |
|---|---|
| Radius | `sm` 6 px, `md` 8 px (inputs, tiles), `lg` 12 px (cards), `xl` 16 px (dialogs, floating cards), `full` (pills, avatars) |
| Shadows | `shadow-sm` (cards), `shadow` , `shadow-lg` (floating things only). Dark mode uses deeper black shadows. |
| Font | Inter Variable (self-hosted through `@fontsource-variable/inter`), system sans-serif fallback |
| Type scale | Page title from `PageHeader`; section 15 px semibold; body `text-sm`; secondary 13 px muted; captions `text-xs`; badges 11 px. No other sizes. |
| Spacing steps | 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8 (10 and 12 for page-level room) |
| Icons | lucide-react, imported one by one (never the whole set) |

## Motion tokens

| Tailwind class | Timing | Used for |
|---|---|---|
| `animate-fade-in` / `animate-fade-out` | 150 ms / 120 ms | overlays |
| `animate-pop-in` / `animate-pop-out` | 160 ms / 120 ms | dialogs |
| `animate-menu-in` / `animate-menu-out` | 150 ms / 100 ms | menus and popovers |
| `animate-reveal` | 260 ms | content replacing its skeleton |
| `animate-rise` | 320 ms | page sections on first load |
| `animate-pop`, `animate-bounce-once` | 320 ms, 500 ms | small celebrations (a badge earned, a tick) |
| `stagger` (class on a list) | 40 ms per item | list items arriving one after another |
| View Transitions | 200–250 ms | moving between pages (header, sidebar and bottom bar stay put) |
| `useCountUp`, `useFill`, `Ring` (`frontend/src/lib/motion.ts`, `components/ui/ring.tsx`) | about 800 ms | numbers counting up, bars and rings filling |

Everything respects `prefers-reduced-motion` (a global safety net in `index.css`, plus
`motion-reduce:` on each moving element).

## Components (`frontend/src/components/ui`)

| File | Exports | Notes |
|---|---|---|
| `button.tsx` | `Button` | variants `primary`, `secondary`, `soft`, `ghost`, `danger`, `link`; sizes `sm`, `md`, `lg`, `icon`; `loading` state |
| `card.tsx` | `Card`, `CardHeader`, `CardBody` | `CardHeader` takes a title, description and an action |
| `dialog.tsx` | `Dialog`, `DialogContent`, `DialogClose`, `DialogTrigger`, `MenuPanel` | centred modals in four widths (`sm` 440, `md` 640, `lg` 800, `xl` 1000 px); the body scrolls, the title bar stays |
| `menu.tsx` | `Menu`, `MenuTrigger`, `MenuContent`, `MenuItem`, `MenuLabel`, `MenuSeparator`, `MenuRadioGroup`, `MenuRadioItem` | pop-up menus (Radix) |
| `input.tsx` | `Field`, `Input`, `Textarea`, `NativeSelect`, `Label` | `Field` gives every input its label and hint |
| `switch.tsx` | `Switch`, `Checkbox` | |
| `password.tsx` | `PasswordInput`, `PasswordStrength` | |
| `tabs.tsx` | `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent` | |
| `table.tsx` | `Table`, `Th`, `Td`, `Tr` | scrolls sideways inside its card on phones |
| `badge.tsx` | `Badge` | tones: neutral, primary, success, warning, danger, info, outline; optional dot |
| `misc.tsx` | `PageHeader`, `StatCard`, `EmptyState`, `ErrorState`, `NoAccessState`, `LoadError`, `Rating` | the loading, empty and error states every page must have |
| `skeleton.tsx` | `Skeleton` | |
| `progress.tsx`, `ring.tsx`, `count-up.tsx` | `Progress`, `Ring`, `CountUp` | animated on first show |
| `avatar.tsx` | `Avatar` | initials or the person's own picture; never stock photos |
| `course-thumb.tsx` | `CourseThumb`, `coverColors` | a generated cover when a course has no image |
| `filter-chips.tsx` | `FilterChips` | list filters |
| `tooltip.tsx` | `Tooltip`, `TooltipProvider` | |
| `theme-toggle.tsx` | `ThemeToggle` | Light, Dark, Match my computer |
| `unsaved.tsx` | `UnsavedChangesPrompt` | "Leave without saving?" |
| `logo.tsx` | `Logo`, `LogoMark` | |

Shared building blocks above the UI kit:

* `frontend/src/features/console/ui.tsx`: staff page parts (`KpiCard`, `StatusPill`,
  `ConfirmDialog`, `DetailSheet` (now a centred dialog, despite the name), `DateRangeSelect`,
  `ExportButton`, `LoadMore`, `BulkBar`, `InfoRow`, filters kept in the address).
* `frontend/src/features/corporate/ui.tsx`: `QueryBlock` (loading, empty and error in one),
  `StatusBadge`, `PersonPicker`.
* `frontend/src/features/catalog/SlotPicker.tsx`: the weekly class time picker (live intakes,
  new on 3 December).

No other UI library is used. Radix primitives sit under the dialogs, menus, popovers, tabs, switches and tooltips.
Toasts come from `sonner`.

## Layouts (`frontend/src/components/layout`)

| Layout | Where |
|---|---|
| `PublicLayout` | the public site: header, footer |
| `LearnerLayout` | signed-in learner pages: site header, light sidebar on desktop, bottom bar on phones (`BottomNav`) |
| `WorkspaceLayout` | the company workspace, the studio and every staff area: dark sidebar, tabs, breadcrumbs, search |
| `BusinessLayout`, `StudioLayout` | the company workspace and the studio, built on `WorkspaceLayout` |
| `SetupLayout` | company setup, a focused page with no sidebar |
| `SiteRoot` | scroll restoration, the leave prompt, View Transitions |
| `WorkspaceSwitcher`, `UserMenu`, `NotificationBell`, `CurrencyMenu`, `NavTabs`, `BackLink` | header and menu parts |

The player (`/learn/:slug/...`) has its own full-screen focus layout.

## Page artwork

31 variants in `backdrops.tsx`: `constellation`, `mosaic`, `waves`, `path`, `contours`,
`blueprint`, `circuit`, `aurora`, `orbit`, `ribbons`, `confetti`, `notebook`, `guilloche`,
`honeycomb`, `checklist`, `signal`, `dials`, `bubbles`, `chartgrid`, `orgchart`, `floorplan`,
`storyboard`, `coins`, `stamp`, `seats`, `timetable`, `folio`, `handover`, `curriculum`,
`spectrum`, `launch`.

They are generated SVG in the theme colours, so they follow light and dark mode, sit behind
the top of the page, fade out under the content and are hidden from screen readers. Which page
uses which is in `screens.md` and in `frontend-rules.md` ("Page artwork").

Most used today: `coins` (13 pages), `timetable` (12), `seats` (12), `ribbons` (10),
`orgchart` (9), `checklist` (9).
