# UI and UX handover: start here

Welcome. This folder gives you what you need to redesign LearnHub's interface. It covers what
the product is, who uses it, every screen, the design system as it stands, the house writing
style and the rules the rest of the project depends on.

Prepared on 3 December 2026.

## What LearnHub is

A learning platform that a training provider runs under its own name (it is sold to several
providers, so nothing in the UI may hard-code a brand). It combines:

1. **A course marketplace** like Udemy: short courses by instructors, bought one by one, with
   tokens, bundles or an unlimited plan.
2. **Programmes**: longer qualifications in modules and weeks, taken **live** in an intake
   (with a weekly group and tutor) or **recorded** at your own pace, whole or one module at a
   time, paid in full or monthly.
3. **A company workspace**: employers buy seats, give them to staff, set required training,
   and follow compliance in a training matrix and reports.
4. **Staff areas** where the provider runs everything: curriculum, teaching, people,
   finance, support and settings.

Everything works end to end against a real backend (Django API, Postgres, Stripe in test
mode). Nothing in the UI is faked, and the redesign must keep it that way.

## Read in this order

| # | File | Why |
|---|---|---|
| 1 | `roles-and-areas.md` | the five audiences, company roles, staff areas and permissions |
| 2 | `navigation.md` | the navigation layer: how every menu, tab, badge, search and phone bar is built, recipes for changing it, and the full menu of every area |
| 3 | `screens.md` | all 153 screens: address, title, artwork and source file |
| 4 | `design-system.md` | tokens (light and dark), components, layouts, motion, artwork |
| 5 | `frontend-rules.md` | the standing rules for spacing, type, modals, motion, navigation (a copy of `frontend/README.md`) |
| 6 | `ux-writing.md` | voice, button and error wording, and where each kind of text lives |
| 7 | `open-items.md` | what's uneven or out of date today, and the checks every page must pass |
| 8 | `../design/README.md` + `../design/mockups/` | the 48 approved mockups (the original look), with the intentional differences |
| 9 | `../navigation-changes.md` | the story of the 2 December navigation upgrade, and why each choice was made |
| 10 | `../demo-script.md` | a 20 to 30 minute click path through every audience, with the demo accounts |

**Working with an AI coding agent?** Give it `AGENT-BRIEF.md` as its standing instructions:
it sets its scope (the frontend only), the rules it must not break, the checks before anything
is "done", and how to ask the backend team for data.

## What you are free to change

The client wants the interface improved "totally". These are open:

* the visual language: colour values, type, spacing scale, radii, shadows, iconography;
* the component visuals and the layouts (sidebars, headers, cards, tables, dialogs);
* page structure and the order of content;
* the artwork style (`components/art/backdrops.tsx`);
* motion details;
* all interface wording (see `ux-writing.md`).

The automated browser test scripts are **not** a constraint: they will be rewritten after the
redesign, so don't keep a label or layout just because a test clicks it.

## What must stay true

These are client decisions and project rules, not style. If a design needs one of them to
change, raise it with the project owner first.

1. **Real data only.** Every screen shows what the API returns. No placeholder numbers, names,
   charts or photos. Prices, revenue shares, refund windows and commissions are settings or
   client decisions, never constants.
2. **Light and dark mode**, both designed and both checked.
3. **Phones**: every page works at 360 px wide with no sideways scroll. Learners get a bottom
   bar; workspaces a pop-up menu.
4. **No side panels.** Forms and details open in a centred dialog; small choices use a pop-up
   menu or popover. (Decided 2 December 2026.)
5. **Every page has custom artwork** behind its top area, in the theme colours, never a flat
   background, with shapes kept clear of the title and the navigation. The style is yours to
   redesign.
6. **Loading, empty and error states** on every page: skeletons that cross-fade into content,
   an empty state that invites the next step, an error state with a retry.
7. **Accessibility**: labels on every input, `aria-*` on custom controls, everything reachable
   by keyboard with a visible focus ring, sufficient contrast in both themes.
8. **Motion** is subtle (150 to 300 ms), page changes use View Transitions, and everything
   respects "reduce motion".
9. **White label.** The product name, logo and brand colour come from the provider's
   settings; colours are tokens in one file, `frontend/src/index.css`.
10. **British English**, short plain sentences, no jargon.
11. **No stock photos of people.** Avatars are initials or the person's own picture.
12. **No new libraries without asking.** The UI kit is our own (`components/ui`) on Radix
    primitives and Tailwind CSS v4. Icons are lucide, imported one by one.

## If you will also work in the code

* Stack: React 19, Vite, TypeScript, Tailwind CSS v4, Radix, TanStack Query. Data comes only
  from the typed API client (`frontend/src/api/`), whose types are generated from the backend.
  Don't hand-write API types.
* Run it: the backend on `http://localhost:8000` (Django) and the frontend with
  `npm install` then `npm run dev` in `frontend/` (`http://localhost:5173`). Ask the project
  owner for a working `backend/.env` and the demo password; they are never in the docs.
* `http://localhost:5173/design` is a live gallery of the components and artwork in both
  themes. It is the quickest way to see the whole kit.
* Checks before calling a page done: `npx tsc -b` and `npx vite build` in `frontend/`, then
  look at it in light and dark, on a phone width, next to its mockup.
* Folder layout: `src/pages/` (one file per screen), `src/features/<domain>/` (data hooks and
  shared pieces), `src/components/ui/` (the kit), `src/components/layout/` (shells and menus),
  `src/lib/` (helpers: routing, motion, formatting). More in `../STRUCTURE.md`.
* Don't run Prettier on the `.tsx` files: there is no formatter config and it reflows whole
  files.

## The rest of the `docs` folder

You can skip these; they are about the backend, planning and history.

| File or folder | What it is |
|---|---|
| `../build-status.md` | the build log of every milestone (long; search it for a feature name) |
| `../milestones/` | the brief for each milestone (useful for *why* a screen exists) |
| `../features/` | feature plans: programmes, company packages, consumer pricing, staff areas, live intakes |
| `../client-questions.md` | business decisions waiting on the client, each with a default already built |
| `../NEEDS-USER.md`, `../user-actions.md`, `../ANSWERS.md` | questions and answers between the team and the client |
| `../STRUCTURE.md` | how the backend and frontend code is organised |
| `../deploy.md`, `../teams-setup.md` | hosting and the Microsoft Teams set-up |
| `../goal.md`, `../goal-archive-m3-m6.md`, `../overnight-run-log.md`, `../b2c-v2-morning-report.md`, `../working-with-claude.md` | planning and session history |
