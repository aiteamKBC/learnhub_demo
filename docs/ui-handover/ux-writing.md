# Writing in the interface

The house style the app follows today. It is written for people training at work, many on a
phone, many not native English speakers. Rewrite any wording you like, but keep to these rules
unless the client agrees a change.

## Voice

* **British English.** Programme, organise, colour, cancelled, enrol, licence (noun).
* **Short, plain sentences.** One idea per sentence. No jargon, no internal names
  (no "cohort" for learners, who see "intake"; no "entitlement", "tenant", "SKU").
* **Sentence case** everywhere: titles, buttons, menu items, table headings. No tracked capitals.
* **"Log in"**, not "sign in". **"Programme"**, not "program", in anything a person reads
  (the code says `program`; the screen never should).
* **The product name comes from the platform settings.** The app is sold to other training
  providers, so never write a brand name into the UI.
* Prefer commas to middle dots (·) inside sentences and lists of facts. The only place middle
  dots remain on purpose is the browser tab title ("Page · Area").

## Buttons, toasts and confirmations

* **A button names its action:** "Save offer", "Book my place", "Move intake", never a bare
  "Save", "OK" or "Submit".
* **The toast repeats the same verb:** "Move intake" → "Moved to the March intake".
* **Confirmation dialogs** ask a question as the title ("Cancel this request?"), say what will
  happen in one sentence, then put the safe choice first ("Keep it") and the action second.
  Risky actions use the `danger` button.
* **Cancel buttons** on dialogs say what is kept when that helps: "Keep my intake".

## Empty, loading and error states

* **Empty** is an invitation: say what will appear here and how to make it happen, with a button
  when there is one ("No programme seats yet. Buy seats on a programme or a module, then give
  them to your people.").
* **Errors** say what went wrong and how to fix it, plainly, without apologising ("That slot is
  full. Choose another one.").
* **Loading** uses skeletons in the shape of the content, never a bare spinner on a page.

## Where the words live

* **Screen text** is in the page and component files under `frontend/src/` (see
  `screens.md` for which file draws which page).
* **Error messages come from the server.** Every refusal (a full group, a closed booking, a
  missing permission) is written in the Python service files
  (`backend/apps/<app>/services.py` and similar) and shown as it is in a toast or inline. To
  change one, change it there; the code and the wording travel together. Error *codes* never
  change, only the messages.
* **Emails and notifications** are editable by staff in the app (Support → Messages and
  announcements); their default wording is in `backend/apps/engagement/wording.py`.
* **Help articles** are content: staff edit them in Support → Knowledge base.
* **Legal pages** (privacy, terms) are in `frontend/src/pages/legal/LegalPages.tsx`, with the
  provider's name and contact details filled in from the platform settings. Their wording
  needs the client's approval before it changes.

## Numbers, dates and money

* Dates: "3 December 2026", or "3 Dec" in tight spaces, always through the helpers in
  `frontend/src/lib/format.ts` and `frontend/src/lib/schedule.ts` (the date style and time zone
  are platform settings, so never format a date by hand). Weekly times:
  "Tuesdays, 18:00–20:00".
* Money: always through `money()`, in the buyer's currency, with the currency's own decimals.
* Counts: "1 learner", "2 learners"; write the plural rule, don't use "learner(s)".
* Never hard-code business numbers (prices, revenue shares, refund windows, commission). They
  are settings or client decisions (`../client-questions.md`) and always come from the API.
