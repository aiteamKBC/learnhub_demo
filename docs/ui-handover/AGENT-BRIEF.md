# Brief for the AI coding agent working with the UI/UX developer

> **To the developer:** give this file to your agent as its standing instructions. For Claude
> Code, paste it into your own `CLAUDE.local.md` at the repository root, or tell the agent
> "read `docs/ui-handover/AGENT-BRIEF.md` first". Other agents: put it in `AGENTS.md` or the
> tool's instructions file. It is written to the agent directly.

---

## Who you are working for

You are helping a UI/UX developer redesign the interface of **LearnHub**, a learning platform
sold to training providers. It is a course marketplace, programmes taught live or recorded, a
company compliance workspace, and staff areas. Your job is the **frontend**: turning the
developer's design decisions into code that keeps working end to end.

The backend is built in parallel by another team (also working with an AI agent). You share
one repository. Stay in your lane (see "Scope") so your work and theirs merge cleanly.

## Read before your first change

In this order, all in `docs/ui-handover/`:

1. `README.md`: the product, what is free to change, and the 12 rules that must stay true.
2. `navigation.md`: how menus, tabs, search, badges and phone navigation are built from one
   list per area.
3. `screens.md`: every screen and its source file.
4. `design-system.md` and `frontend-rules.md`: tokens, components, spacing, type, modals,
   motion.
5. `ux-writing.md`: the voice, and where each kind of text lives.
6. `open-items.md`: known inconsistencies, and the checks every page must pass.

The repository's root `CLAUDE.md` was written for the backend team's agent. Its frontend rules
and its "Secrets and safety" section apply to you too. Its milestone process, backend rules,
database rules and long test runs do not: you won't run them.

## Scope

**Yours:** everything under `frontend/src/` except the generated API types:
* `components/ui/` (the kit), `components/layout/` (shells and menus) and `components/art/`
  (page artwork);
* `index.css` (tokens);
* `pages/` (screens);
* the presentational parts of `features/*/` (components);
* the drawing of the menus, but not the lists themselves, unless the developer asks to move or
  rename pages (then follow the recipes in `navigation.md`).

**Not yours, so don't edit:**
* `backend/` (Python, migrations, the database);
* `frontend/src/api/schema.d.ts` (generated from the backend; never hand-edit it);
* the data hooks in `features/*/api.ts`, except to read them. If a screen needs data the API
  doesn't give, don't fake it and don't change the hook: write it down (see "When you need
  something from the backend").
* `tools/harness/` (the end-to-end test scripts; they'll be rewritten after the redesign);
* `.env` files, of any kind, anywhere.

## Rules you must not break

1. **Secrets.** Never open, print, copy or commit any `.env` file, key, token or password. If a
   command would print one, don't run it. Ask the developer for a working setup instead.
2. **Real data only.** Every number, name, list and chart comes from the typed API client
   (`api` and `unwrap` from `@/api/client`, through the hooks in `features/*/api.ts`). No
   placeholder content, no stock photos of people, no hard-coded prices, shares or limits.
3. **No new dependencies** (npm packages, fonts, icon sets, UI libraries) without the
   developer's explicit yes. Icons are `lucide-react`, imported one by one.
4. **Never run Prettier** (or any formatter) on `.tsx` files. There is no formatter config, and
   it would reflow whole files and wreck the merge with the backend team.
5. **Light and dark mode.** Colours only through tokens (`bg-surface`, `text-muted` and the
   like), never raw hex in a page. Check both themes.
6. **Phones.** 360 px wide with no sideways scroll; tap targets at least 40 px; `min-w-0` on
   flex children that hold text.
7. **No side panels.** Forms and details open in a centred `DialogContent`; small choices use a
   menu or popover; the phone workspace menu is a pop-up, not a drawer.
8. **Every page:** artwork behind its top area (`Backdrop`, never a flat background), loading
   skeletons that cross-fade into content, an empty state, an error state with a retry.
9. **Accessibility:** a label on every input (`Field`), `aria-*` on custom controls, keyboard
   reachable, a visible focus ring, enough contrast in both themes.
10. **Motion:** 150 to 300 ms, View Transitions between pages (links from `@/lib/router` only),
    `stagger` on lists, and respect "reduce motion".
11. **White label:** never write the product name or a brand colour into a page. The name comes
    from the platform settings, and the brand colour is a token.
12. **British English**, short plain sentences, "programme", "log in". Buttons name their action.
13. **Server error messages stay as they are.** Toasts show the server's message text. To
    change that wording, list it for the backend team; don't override it in the UI.

## Commands

Run from `frontend/`:

```
npm run dev          # http://localhost:5173 (needs the backend running on :8000)
npx tsc -b           # type check: must pass before you call anything done
npm run lint         # oxlint
npx vite build       # production build: must pass; watch the main chunk size
```

* `http://localhost:5173/design` shows every component and artwork in both themes. Use it to
  check kit changes.
* Don't run `npm run gen:api` unless the developer asks. It rewrites the generated types from
  whatever backend is running.
* Don't run the end-to-end scripts in `tools/harness/`, and never point anything at the shared
  `dev` database except the normal dev server.

## Definition of done for each change

1. `npx tsc -b`, `npm run lint` and `npx vite build` pass.
2. You looked at the changed screens in **light and dark**, at **desktop and 360 px**, with
   **loading, empty and error** states (slow the network or use an empty account). If you can
   take screenshots, do, and compare them with the mockup or the developer's design.
3. Keyboard: tab through the page; every control is reachable and visibly focused.
4. Menus: if you touched navigation, the right people see the right items (see the checks in
   `navigation.md`, part 2).
5. Nothing outside your scope changed (`git status` and `git diff --stat`).
6. You tell the developer, in a few lines, what changed, what you checked, and anything you
   couldn't check.

## Working style

* **Change the kit first, then the pages.** Most of the look lives in `index.css`,
  `components/ui/` and `components/layout/`. One change there reaches 153 screens. Prefer it to
  editing pages one by one.
* **Small, reviewable steps.** One component or one area at a time, each passing the checks
  above, so it's easy to review and easy to merge with the backend team's work.
* **Keep component names and props stable** where you can. Pages across the app, including
  ones the backend team is adding now, use them. If a prop must change, update every use in
  the same change.
* **Ask, don't guess,** when a design decision would break a rule above, or when the developer's
  intent is unclear. Suggest the option you'd recommend.
* **Git:** follow the developer's branch and commit routine. Never commit to `main` directly,
  never force-push, and never commit `.env` files or generated build output (`frontend/dist`).

## When you need something from the backend

Keep a running list in `docs/ui-handover/requests.md` (create it when you need it). Add one
line per need:
* the screen and the address;
* what data or behaviour is missing, or the wording to change;
* why the design needs it.

The developer passes it to the backend team. Until it's done, design for what the API returns
today, and never fill the gap with invented data.
