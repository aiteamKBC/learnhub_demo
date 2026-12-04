# Known gaps and things worth knowing before you start

Facts found while preparing this handover (3 December 2026). None of them is a bug that
stops the app; they are the places where the current UI is uneven, out of date or waiting on a
decision.

## The reference material is older than the app

* **The mockups (`../design/mockups/`) predate two decisions.** Read them for layout, content
  and density, not for these two patterns:
  * They show **right-hand side panels** for details and forms. Since 2 December 2026 there are
    no side panels: everything opens as a **centred dialog**, and small choices use a pop-up
    menu.
  * They show a **slide-in drawer** for workspace menus on phones. It is now a **pop-up menu**
    that grows from the menu button at the top left. Learners keep the bottom bar.
* **The mockups only cover the marketplace.** The company workspace, the six staff areas,
  programmes, intakes, seats and live training were never mocked. They follow the specs in
  `../design/README.md` and the closest mockup.
* **Screenshots.** The repository's `shots/` folder holds screenshots from the build
  milestones (late November). They predate the 2 December restructure of menus, modals and
  copy, so don't use them as the current look.

## Inconsistencies you will see

* **"Program" and "programme".** The house spelling is "programme". About 70 strings use it,
  but 9 still say "program", mostly on the company seat pages ("Buy program seats", "No
  program seats yet", "Choose programs or single modules", and the team progress card).
* **Middle dots.** Some older pages join facts with " · " (for example the intake picker on
  the course page: "Spring · starts 3 Mar · 4 places left"). The house style is commas.
* **Browser tab titles** are "Page · Area · LearnHub" in the code; at runtime "LearnHub" is
  swapped for the provider's platform name. `screens.md` writes them as "Page, Area".

## Open decisions (not yours to make, but they affect screens)

* **An instructor "Profile" page.** Mockup 15 shows one in the studio menu; it isn't built.
  Instructors edit their name and photo in Account. Waiting on the client
  (`../NEEDS-USER.md`, item 5).
* **Business questions with a default already built** are in `../client-questions.md`
  (refund rules, revenue shares, wording of some offers). Design for the data the API returns;
  don't hard-code any of these numbers.

## New and still settling

* **Live intakes (3 December 2026, milestone M38, in progress).** New screens and parts:
  * the course page buy box now asks for a **weekly class time** when an intake's groups are
    set (`features/catalog/SlotPicker.tsx`);
  * a "your live place" box for learners on a programme page (`features/catalog/LivePlace.tsx`),
    with dialogs to change the class time and move to a later intake;
  * a "Weekly class times" card on `/business/program-seats` for company admins;
  * on the staff intake page (`/curriculum/cohorts/:id`): "Waiting for a weekly slot", "Ask
    them to choose" and the "below its minimum" decision (run, move everyone, or cancel and
    refund) in `pages/console/programs/IntakeLive.tsx`.

  These were built on 3 December and haven't had their screenshot and phone pass yet. Treat
  them as first drafts in the existing style.

## Checks every redesigned page must still pass

These are how the project tells "done" from "nearly done" (from `../../CLAUDE.md`):

* light **and** dark mode;
* a phone at 360 px wide with no sideways scroll;
* loading (skeleton), empty and error states;
* keyboard: every control reachable, labelled, with a visible focus ring; `aria-*` on custom
  controls;
* motion is subtle (150–300 ms) and off under "reduce motion";
* custom artwork behind the page, never a flat background, with shapes clear of the title and
  the navigation.
