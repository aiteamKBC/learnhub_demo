# M25: Who sees what (account kinds, menus and the focused setup page) (DRAFT for review)

Status: draft from a planning session with the user, 2026-11-29. Not built.
Why: a person who signed up as an "Organisation" got a normal personal account. The setup page sat in the learner
layout, and the account menu offered Token wallet, Unlimited plan, Packages, Wishlist and Teach to everyone. The
"Learner / Organisation" switch on sign-up only changed wording and the landing page; nothing was saved.
Product rule: sold to many providers. Visibility follows the account kind and the company role (permissions), never
a hard-coded company.

## Decisions (user, 2026-11-29)
| # | Topic | Decision |
|---|-------|----------|
| V1 | Organisation sign-up | Creates a **company-only account**, saved at sign-up. It sees the company workspace and setup, and its own company's training. No shopping: no wallet, Unlimited plan, Packages, Wishlist, cart or Teach. |
| V2 | People a company invites as learners | **Full marketplace too.** Company training plus everything a personal learner has (buying, wallet, plans, Teach). |
| V3 | Setup wizard (`/business/start`) | A **focused page** with its own clean layout: logo, steps and form, no learner sidebar (in the spirit of ChatGPT's organisation sign-up). |
| V4 | Company admins and managers | **Workspace first.** The company dashboard and their company training lead. Personal learning and shopping show only if the account is a personal one (V1 and V5). |

## Proposed rules (fill the gaps; confirm in review)
- **V5: Account kind.**
  - A new field `User.account_kind` with the values `personal` (default; every existing account) or `company`.
  - It is set to `company` by:
    - email sign-up with `?as=org`;
    - Google/Microsoft sign-up started from the Organisation side;
    - a NEW account created by accepting an **owner, admin, manager or compliance** invite.
  - A new account from a **learner** invite stays `personal` (V2).
  - An existing account never changes kind because of an invite.
- **V6: Turning personal on.** A company-only person can choose "Also learn for yourself" (account menu or Settings).
  That switches the account to `personal` and shows the marketplace. It is one way, with no switch back in v1.
- **V7: Where people land after logging in.**
  - Company-only: `/business`, or `/business/start` while the company is being set up.
  - Personal: `/learn`, as now, unless they used the Organisation log-in side.
- **V8: Staff and instructors are unchanged.**
  - The "Admin console" link follows `is_staff`.
  - "Instructor studio" follows `is_instructor`, even on a company-only account.
  - "Teach on LearnHub" (the application) is personal-only.

## Who sees what (target)
Legend: ✓ shown, – hidden, (c) the company's items only.

| Surface | Visitor | Personal learner | Company learner (V2) | Company-only owner/admin | Company-only manager / compliance | Personal account that also runs a company |
|---|---|---|---|---|---|---|
| Header: Courses, Plans, search | ✓ | ✓ | ✓ | – (search becomes company search or is hidden) | – | ✓ |
| Header: cart, currency | ✓ | ✓ | ✓ | – | – | ✓ |
| Header: "For organisations" | ✓ | ✓ | ✓ | – | – | – |
| Menu: company dashboard / Finish setting up | – | – | – | ✓ (first) | ✓ (first) | ✓ (first) |
| Menu: My learning | – | ✓ | ✓ | ✓ (c) | ✓ (c) | ✓ |
| Menu: Wishlist, Purchase history | – | ✓ | ✓ | – | – | ✓ |
| Menu: Token wallet, Unlimited plan, Packages | – | ✓ | ✓ | – | – | ✓ |
| Menu: Train your team | – | ✓ | ✓ | – (already has a company) | – | – |
| Menu: Teach on LearnHub | – | ✓ | ✓ | – | – | ✓ |
| Menu: "Also learn for yourself" (V6) | – | – | – | ✓ | ✓ | – |
| Menu: Learning as (Personal / company) | – | – | ✓ | – (always the company) | – | ✓ |
| Learner sidebar: Browse courses, Wishlist, Purchase history | – | ✓ | ✓ | – | – | ✓ |
| Learner sidebar: My learning, Required training, Certificates, Notifications, Help, Settings | – | ✓ | ✓ | ✓ (c) | ✓ (c) | ✓ |
| Learner sidebar: Achievements, Inclusion test | – | ✓ | ✓ | ✓ | ✓ | ✓ |
| `/business/start` | sign-up first | focused page (V3) | focused page | focused page | – (owner/admin only) | focused page |
| Company workspace | – | – | – | by role, as today | by role, as today | by role, as today |

Pages a company-only account may not use (`/wallet`, `/subscription`, `/packages`, `/cart`, `/checkout`,
`/wishlist`, `/teach`) redirect to `/business`. The API also refuses buying for a company-only account (code
`company_account`), so hiding the links is not the only protection.

## Work packages
1. **Backend:**
   - additive migration `identity 0008_account_kind` (`varchar`, `db_default` `personal`);
   - set the kind at sign-up (email and social, from the audience) and on accepting a staff invite;
   - `me` returns `account_kind`;
   - `POST /me/personal` (V6);
   - buying endpoints refuse `company` accounts;
   - tests.
2. **Frontend:**
   - the menu and both sidebars read one helper, `useVisibility()` (account kind + company roles);
   - the header hides the shop for company-only accounts;
   - a route guard for the pages a company-only account may not use;
   - login landing (V7).
3. **Focused setup layout (V3):**
   - `SetupLayout`: logo, the stepper, light/dark toggle and the account menu;
   - its own artwork variant, with shapes kept clear of the steps;
   - works on a phone;
   - `/business/start` moves into it.
4. **E2E `e2e_m25.js`:**
   - organisation sign-up → focused setup → company-only menu (no shop links; shop pages redirect);
   - a learner invite → full marketplace;
   - a staff invite on a new account → company-only;
   - "Also learn for yourself" → marketplace appears;
   - phone and dark screenshots.

## Open questions
- Should a company-only owner see **Purchase history** for their own seat orders, or only the company's Billing
  page? Proposed: company Billing only.
- Existing accounts that already own a company stay `personal`, so nothing changes for them. Should a one-off
  command switch owners who have never bought anything personally to `company`? Proposed: no; leave existing data.
