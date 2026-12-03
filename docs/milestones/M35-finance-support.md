# M35: Finance and Support areas, Admin › Integrations

Plan: `docs/features/role-areas-v1/plan.md` §2 and §4 M35. Status: built (2026-12-02); tests written, run at the end of the day (R15).
Decisions (2026-12-02): **Q3 no**: refunds keep the existing finance permissions (no `finance.refund`, no role rows
change). **Q6 a simple article list**: there was no help or knowledge base, so Support starts one; published
articles are public on `/help`.

M28 already moved every money and support page into its area. M35 adds what those areas lacked: a real home for
each, the company billing view, the knowledge base and the Admin console's integrations.

## Finance (`/finance`)
- **Overview** (`/finance`, new; replaces the old platform dashboard there):
  - KPIs: revenue (every stream), refunds, payouts waiting, what companies still owe;
  - revenue per day;
  - "Needs attention": failed or overdue company instalments, overdue learner monthly plans, company refunds to make
    or decide, payout requests, failed payments;
  - revenue by stream: learner orders, subscriptions, company packages, company programme seats.
  - Every figure is compared with the period before.
- **Company billing** (`/finance/company-billing`, new): KPIs (paid in 12 months, still owed, overdue or failed,
  refunds to make), then tabs:
  - **Orders**: course packages and programme seat orders together, newest first;
  - **Instalments**: every company instalment by due date, with upcoming, overdue, failed and paid;
  - **Refunds**: company cancellations and refunds, not postponements.
  - Read only. Changes stay on Company packages and Refunds and departures.
- **Monthly plans** (`/finance/monthly-plans`, new): learners paying a programme place monthly (M21). Shows payments
  made, overdue and when access pauses.
- **Money rules:**
  - A company package paid in full counts at its GBP value when paid.
  - A package paid by instalments counts each instalment when it is paid, never the whole purchase.
  - Programme seat orders count when paid.
  - Learner orders and subscriptions are counted as in Sales & orders.
  - Other currencies are converted at the latest rate, for reporting only.

## Support (`/support-desk`)
- **Overview** (new): cards for Tickets (new, unassigned, waiting for the customer, urgent flag), Reviews and
  reports, Messages and announcements, and the Knowledge base.
- **Tickets**, **Messages and announcements**: the old Communications page split in two. Announcements and
  notification wording stay with Admin (`settings.manage`), as decided before. `/support-desk/communications?tab=…`
  redirects to the right page.
- **Reviews and reports**: unchanged (renamed in the menu).
- **Knowledge base** (`/support-desk/help`, new):
  - Staff write articles: title, category, summary and a rich-text body (cleaned with nh3).
  - An article is a draft, published or archived.
  - The address (slug) follows the title until the first publish, then never changes.
- **Public help centre** (`/help`, `/help/:slug`, new): search every published article, browse by category, and see
  related articles. The learner's Help & support page links to it, and a new request suggests matching articles
  while the subject is typed.

## Admin console (`/console`)
- **Home** (new): the platform health grid (moved from the old dashboard), integrations that need checking, the
  latest audit entries, and a card per admin page.
- **Integrations** (`/console/integrations`, new; read only):
  - Microsoft Teams, Email, Stripe, Bunny video, file storage and Breathe HR, each with a live check cached for a
    minute.
  - The Breathe HR connections that need attention, and background work (jobs, webhooks, Stripe events, exchange
    rates).
  - Never a key: only whether it works.

## Permissions
- Finance overview and monthly plans: `finance.view`.
- Company billing: `finance.view` or `companies.manage`.
- Support pages: `support.manage`.
- Integrations: `settings.manage`.
- The health grid: `settings.manage` or `finance.view`.

## Data
- New table `engagement.help_articles` (reference RLS: everyone reads, only staff write; drafts are filtered by the
  query).
- Migrations `engagement 0016_m35_help_articles`, `0017_m35_help_security`.

## Acceptance
- `tools/harness/e2e_m35.js`:
  - the three Finance pages;
  - Support's home, tickets and messages, and the old link redirect;
  - an article written, published, found on `/help` and suggested to a learner;
  - the Admin home and Integrations;
  - each area closed to the other roles;
  - dark and phone screenshots, with no sideways scroll.
