# Every screen in the app

Generated on 3 December 2026 from the route files (`frontend/src/app/router.tsx`,
`frontend/src/app/staff-routes.tsx`, `frontend/src/features/corporate/routes.tsx`). If a route
is added later, the route files are the truth.

How to read the table:

* **Address**: the path in the browser. `:slug`, `:id` and the like are filled in from data.
* **Page title**: what the browser tab shows. Staff pages show "Page, Area".
* **Artwork**: the `Backdrop` variant drawn behind the page (see `design-system.md`). "area
  default" means the layout picks it: each staff area, the company workspace and the studio
  have their own (see `roles-and-areas.md`).
* **Source file**: the page component. Shared pieces live in `frontend/src/features/<domain>/`.

To find the approved mockup for a screen, use the index in `../design/README.md`. Many screens
(company workspace, staff areas, programmes, live intakes) were never mocked: they follow the
closest mockup and the specs in that README.


## Public site (anyone)

| Address | Page title | Artwork | Source file |
|---|---|---|---|
| `/` | Online courses and team training | area default | `frontend/src/pages/HomePage.tsx` |
| `/courses` | Browse courses | area default | `frontend/src/pages/CoursesPage.tsx` |
| `/courses/:slug` | Course | area default | `frontend/src/pages/CoursePage.tsx` |
| `/design` | - | area default | `frontend/src/pages/DesignPage.tsx` |
| `/plans` | Plans | area default | `frontend/src/pages/shop/PlansPage.tsx` |
| `/verify` | Verify a certificate | area default | `frontend/src/pages/VerifyPage.tsx` |
| `/verify/:code` | Verify a certificate | area default | `frontend/src/pages/VerifyPage.tsx` |
| `/interest/unsubscribe` | Unsubscribe | signal | `frontend/src/pages/InterestUnsubscribePage.tsx` |
| `/privacy` | Privacy policy | area default | `frontend/src/pages/legal/LegalPages.tsx` |
| `/help` | Help centre | area default | `frontend/src/pages/help/HelpPages.tsx` |
| `/help/:slug` | Help article | area default | `frontend/src/pages/help/HelpPages.tsx` |
| `/terms` | Terms of use | area default | `frontend/src/pages/legal/LegalPages.tsx` |
| `/cart` | Your cart | area default | `frontend/src/pages/shop/CartPage.tsx` |
| `/checkout/success` | Thank you | area default | `frontend/src/pages/shop/CheckoutSuccessPage.tsx` |

## Sign in, sign up and invitations

| Address | Page title | Artwork | Source file |
|---|---|---|---|
| `/login` | Log in | area default | `frontend/src/pages/auth/LoginPage.tsx` |
| `/signup` | Sign up | area default | `frontend/src/pages/auth/SignupPage.tsx` |
| `/account/verify-email/:key` | Confirm your email | area default | `frontend/src/pages/auth/VerifyEmailPage.tsx` |
| `/account/password/reset` | Reset your password | area default | `frontend/src/pages/auth/ForgotPasswordPage.tsx` |
| `/account/password/reset/key/:key` | Choose a new password | area default | `frontend/src/pages/auth/ResetPasswordPage.tsx` |
| `/invite/:token` | Invitation | area default | `frontend/src/pages/InvitePage.tsx` |

## Learner (signed in)

| Address | Page title | Artwork | Source file |
|---|---|---|---|
| `/learn` | My learning | area default | `frontend/src/pages/MyLearningPage.tsx` |
| `/learn/certificates` | My certificates | guilloche | `frontend/src/pages/learner/CertificatesPage.tsx` |
| `/learn/achievements` | Achievements | honeycomb | `frontend/src/pages/learner/AchievementsPage.tsx` |
| `/learn/inclusion` | Inclusion test | spectrum | `frontend/src/pages/learner/InclusionPage.tsx` |
| `/learn/required` | Required training | checklist | `frontend/src/pages/learner/RequiredTrainingPage.tsx` |
| `/learn/:slug/record` | My record | curriculum | `frontend/src/pages/learner/ProgramRecordPage.tsx` |
| `/learn/:slug/sessions` | Live sessions | timetable | `frontend/src/pages/learner/ProgramSessionsPage.tsx` |
| `/notifications` | Notifications | signal | `frontend/src/pages/learner/NotificationsPage.tsx` |
| `/wishlist` | Wishlist | area default | `frontend/src/pages/shop/WishlistPage.tsx` |
| `/account/orders` | Orders | ribbons | `frontend/src/pages/shop/OrdersPage.tsx` |
| `/wallet` | Token wallet | coins | `frontend/src/pages/b2c/WalletPage.tsx` |
| `/wallet/buy` | Buy tokens | coins | `frontend/src/pages/b2c/TokenBuyPage.tsx` |
| `/wallet/result` | Confirming payment | coins | `frontend/src/pages/b2c/TokenResultPage.tsx` |
| `/subscription` | Unlimited plan | ribbons | `frontend/src/pages/b2c/SubscriptionPage.tsx` |
| `/packages` | Course bundles | ribbons | `frontend/src/pages/b2c/PackagesPage.tsx` |
| `/checkout/review` | Review your order | ribbons | `frontend/src/pages/b2c/CheckoutReviewPage.tsx` |
| `/account` | Account | dials | `frontend/src/pages/learner/AccountPage.tsx` |
| `/teach` | Teach on LearnHub | blueprint | `frontend/src/pages/studio/TeachPage.tsx` |
| `/teach/invite/:token` | Instructor invitation | blueprint | `frontend/src/pages/studio/InstructorInvitePage.tsx` |
| `/staff/invite/:token` | Staff invitation | orgchart | `frontend/src/pages/staff/StaffInvitePage.tsx` |
| `/support` | Help and support | bubbles | `frontend/src/pages/learner/SupportPages.tsx` |
| `/support/:id` | Support request | bubbles | `frontend/src/pages/learner/SupportPages.tsx` |
| `/learn/live` | My live training | timetable | `frontend/src/features/corporate/MyLiveTrainingPage.tsx` |

## Course player (full screen)

| Address | Page title | Artwork | Source file |
|---|---|---|---|
| `/learn/:slug/*` | Learning | area default | `frontend/src/pages/learn/PlayerPage.tsx` |

## Company setup

| Address | Page title | Artwork | Source file |
|---|---|---|---|
| `/business/start` | Set up your company | area default | `frontend/src/pages/business/CompanyStartPage.tsx` |

## Company workspace (/business)

| Address | Page title | Artwork | Source file |
|---|---|---|---|
| `/business/matrix` | Training matrix | area default | `frontend/src/pages/business/MatrixPage.tsx` |
| `/business/requirements` | Requirements | checklist | `frontend/src/pages/business/RequirementsPage.tsx` |
| `/business/reports` | Reports | chartgrid | `frontend/src/pages/business/ReportsPage.tsx` |
| `/business/people` | People | orgchart | `frontend/src/pages/business/PeoplePage.tsx` |
| `/business/inclusion` | Inclusion results | spectrum | `frontend/src/pages/business/InclusionResultsPage.tsx` |
| `/business/people/:memberId` | @/features/compliance/api | orgchart | `frontend/src/pages/business/PersonPage.tsx` |
| `/business/units` | Locations and teams | floorplan | `frontend/src/pages/business/UnitsPage.tsx` |
| `/business/hr-system` | HR system | handover | `frontend/src/pages/business/HrSystemPage.tsx` |
| `/business/invites` | Invitations | orgchart | `frontend/src/pages/business/InvitesPage.tsx` |
| `/business/library` | Course library | mosaic | `frontend/src/pages/business/LibraryPage.tsx` |
| `/business/assign` | Assign training | mosaic | `frontend/src/pages/business/AssignPage.tsx` |
| `/business/billing` | Billing | ribbons | `frontend/src/pages/business/BillingPage.tsx` |
| `/business/settings` | Company settings | dials | `frontend/src/pages/business/CompanySettingsPage.tsx` |
| `/business/support` | Help and support | bubbles | `frontend/src/pages/learner/SupportPages.tsx` |
| `/business/support/:id` | Support request | bubbles | `frontend/src/pages/learner/SupportPages.tsx` |
| `/business` | Company overview | area default | `frontend/src/pages/business/ComplianceDashboard.tsx` |
| `/business/corporate` | Training overview | seats | `frontend/src/pages/business/corporate/CorporateOverviewPage.tsx` |
| `/business/marketplace` | Marketplace | seats | `frontend/src/pages/business/corporate/MarketplacePage.tsx` |
| `/business/packages` | Course packages | seats | `frontend/src/pages/business/corporate/PackagesPage.tsx` |
| `/business/purchases` | Purchases | ribbons | `frontend/src/pages/business/corporate/PurchasesPage.tsx` |
| `/business/seats` | Course seats | seats | `frontend/src/pages/business/corporate/SeatsPage.tsx` |
| `/business/program-seats` | Programme seats | seats | `frontend/src/pages/business/corporate/ProgramSeatsPage.tsx` |
| `/business/program-seats/buy` | Buy program seats | seats | `frontend/src/pages/business/corporate/BuySeatsPage.tsx` |
| `/business/team` | My team | orgchart | `frontend/src/pages/business/TeamPage.tsx` |
| `/business/live-bookings` | Short-course live training | timetable | `frontend/src/pages/business/corporate/LiveTrainingPage.tsx` |
| `/business/cancellations` | Refunds and changes | ribbons | `frontend/src/pages/business/corporate/CancellationsPage.tsx` |

## Instructor studio (/studio)

| Address | Page title | Artwork | Source file |
|---|---|---|---|
| `/studio/courses` | My courses, Studio | area default | `frontend/src/pages/studio/StudioCoursesPage.tsx` |
| `/studio/courses/:courseId` | Course builder, Studio | area default | `frontend/src/pages/studio/CourseBuilderPage.tsx` |
| `/studio/courses/:courseId/curriculum` | Curriculum, Studio | storyboard | `frontend/src/pages/studio/CourseBuilderPage.tsx` |
| `/studio/courses/:courseId/:tab` | Course builder, Studio | area default | `frontend/src/pages/studio/CourseBuilderPage.tsx` |
| `/studio/students` | Students, Studio | area default | `frontend/src/pages/studio/StudentsPage.tsx` |
| `/studio/grading` | Assignments, Studio | area default | `frontend/src/pages/studio/GradingPage.tsx` |
| `/studio/questions` | Q&A and reviews, Studio | area default | `frontend/src/pages/studio/QuestionsPage.tsx` |
| `/studio/revenue` | Sales and earnings, Studio | coins | `frontend/src/pages/studio/RevenuePage.tsx` |
| `/studio/payouts` | Payouts, Studio | coins | `frontend/src/pages/studio/PayoutsPage.tsx` |
| `/studio` | Instructor dashboard | area default | `frontend/src/pages/studio/StudioDashboard.tsx` |

## Staff area: Curriculum (/curriculum)

| Address | Page title | Artwork | Source file |
|---|---|---|---|
| `/curriculum/catalogue` | Programmes and courses, Curriculum | curriculum | `frontend/src/pages/staff/curriculum/CataloguePage.tsx` |
| `/curriculum/programs/:programId` | Programme, Curriculum | curriculum | `frontend/src/pages/console/programs/ProgramPage.tsx` |
| `/curriculum/cohorts/:cohortId` | Cohort, Curriculum | timetable | `frontend/src/pages/console/programs/CohortPage.tsx` |
| `/curriculum/courses` | Marketplace catalogue, Curriculum | mosaic | `frontend/src/pages/console/CoursesPage.tsx` |
| `/curriculum/certificates` | Certificates, Curriculum | guilloche | `frontend/src/pages/console/CertificatesPage.tsx` |
| `/curriculum/approvals` | Course approvals, Curriculum | stamp | `frontend/src/pages/console/ApprovalsPage.tsx` |
| `/curriculum/delivery` | Delivery, Curriculum | timetable | `frontend/src/pages/staff/curriculum/delivery/DeliveryHubPage.tsx` |
| `/curriculum/delivery/cohorts` | Cohorts, Curriculum | timetable | `frontend/src/pages/staff/curriculum/delivery/DeliveryCohortsPage.tsx` |
| `/curriculum/delivery/groups` | Groups, Curriculum | seats | `frontend/src/pages/staff/curriculum/delivery/GroupsBoardPage.tsx` |
| `/curriculum/delivery/calendar` | Timetables, Curriculum | timetable | `frontend/src/pages/staff/curriculum/delivery/DeliveryCalendarPage.tsx` |
| `/curriculum/delivery/placement` | Learner placement, Curriculum | seats | `frontend/src/pages/staff/curriculum/delivery/PlacementPage.tsx` |
| `/curriculum/delivery/closures` | Holiday calendars and closures, Curriculum | checklist | `frontend/src/pages/staff/curriculum/delivery/ClosuresPage.tsx` |
| `/curriculum/quality` | Quality, Curriculum | stamp | `frontend/src/pages/staff/curriculum/quality/QualityHubPage.tsx` |
| `/curriculum/quality/checks` | Quality checks, Curriculum | checklist | `frontend/src/pages/staff/curriculum/quality/ChecksPage.tsx` |
| `/curriculum/quality/checks/:checkId` | Quality check, Curriculum | checklist | `frontend/src/pages/staff/curriculum/quality/CheckPage.tsx` |
| `/curriculum/quality/forms` | Check forms, Curriculum | checklist | `frontend/src/pages/staff/curriculum/quality/CheckFormsPage.tsx` |
| `/curriculum/quality/ksb-coverage` | KSB coverage, Curriculum | curriculum | `frontend/src/pages/staff/curriculum/quality/KsbCoveragePage.tsx` |
| `/curriculum/quality/content` | Published content, Curriculum | storyboard | `frontend/src/pages/staff/curriculum/quality/ContentPage.tsx` |
| `/curriculum/quality/reports` | Curriculum reports, Curriculum | chartgrid | `frontend/src/pages/staff/curriculum/quality/ReportsPage.tsx` |
| `/curriculum/library` | Library, Curriculum | curriculum | `frontend/src/pages/staff/curriculum/library/LibraryHubPage.tsx` |
| `/curriculum/library/ksbs` | KSB standards, Curriculum | curriculum | `frontend/src/pages/staff/curriculum/library/KsbStandardsPage.tsx` |
| `/curriculum/library/weeks` | Week templates, Curriculum | storyboard | `frontend/src/pages/staff/curriculum/library/WeekTemplatesPage.tsx` |
| `/curriculum/library/questions` | Question bank, Curriculum | notebook | `frontend/src/pages/staff/curriculum/library/QuestionBankPage.tsx` |
| `/curriculum/library/free-courses` | Free courses, Curriculum | mosaic | `frontend/src/pages/staff/curriculum/CataloguePage.tsx` |
| `/curriculum/workshops` | Workshops, Curriculum | timetable | `frontend/src/pages/console/programs/WorkshopsPage.tsx` |
| `/curriculum/hours` | Hours to approve, Curriculum | checklist | `frontend/src/pages/console/programs/OtjApprovalsPage.tsx` |
| `/curriculum/seat-swaps` | Seat swaps, Curriculum | seats | `frontend/src/pages/console/programs/SeatSwapsPage.tsx` |
| `/curriculum/live-training` | Short-course live training, Curriculum | timetable | `frontend/src/pages/console/corporate/CorporateLivePage.tsx` |
| `/curriculum` | Curriculum | area default | `frontend/src/pages/staff/curriculum/CurriculumHomePage.tsx` |
| `/curriculum/courses/:courseId (and /curriculum, /:tab)` | Course builder | storyboard on the curriculum tab | `frontend/src/pages/studio/CourseBuilderPage.tsx` |

## Staff area: Teaching (/teaching)

| Address | Page title | Artwork | Source file |
|---|---|---|---|
| `/teaching/groups` | My groups, Teaching | seats | `frontend/src/pages/console/programs/TeachingPage.tsx` |
| `/teaching/groups/:groupId` | Group, Teaching | seats | `frontend/src/pages/staff/teaching/TeachingGroupPage.tsx` |
| `/teaching/timetable` | Timetable, Teaching | timetable | `frontend/src/pages/staff/teaching/TeachingTimetablePage.tsx` |
| `/teaching/registers` | Registers, Teaching | checklist | `frontend/src/pages/staff/teaching/TeachingPastPage.tsx` |
| `/teaching/recordings` | Recordings, Teaching | storyboard | `frontend/src/pages/staff/teaching/TeachingPastPage.tsx` |
| `/teaching/marking` | Marking, Teaching | stamp | `frontend/src/pages/staff/teaching/TeachingMarkingPage.tsx` |
| `/teaching/hours` | Hours to approve, Teaching | checklist | `frontend/src/pages/console/programs/OtjApprovalsPage.tsx` |
| `/teaching/workshops` | Workshops, Teaching | timetable | `frontend/src/pages/console/programs/WorkshopsPage.tsx` |
| `/teaching` | Today, Teaching | area default | `frontend/src/pages/staff/teaching/TeachingTodayPage.tsx` |

## Staff area: People (/people)

| Address | Page title | Artwork | Source file |
|---|---|---|---|
| `/people/staff` | Staff, People | orgchart | `frontend/src/pages/staff/people/StaffPage.tsx` |
| `/people/learners` | Learners, People | orgchart | `frontend/src/pages/console/StudentsPage.tsx` |
| `/people/instructors` | Instructors, People | orgchart | `frontend/src/pages/console/InstructorsPage.tsx` |
| `/people/companies` | Companies, People | contours | `frontend/src/pages/console/CompaniesPage.tsx` |
| `/people/company-reports` | Company reports, People | chartgrid | `frontend/src/pages/console/corporate/CorporateReportsPage.tsx` |
| `/people/roles` | Roles and permissions, People | orgchart | `frontend/src/pages/console/programs/RolesPage.tsx` |
| `/people` | People | area default | `frontend/src/pages/staff/people/PeopleHomePage.tsx` |

## Staff area: Finance (/finance)

| Address | Page title | Artwork | Source file |
|---|---|---|---|
| `/finance/sales` | Sales, Finance | coins | `frontend/src/pages/console/SalesPage.tsx` |
| `/finance/monthly-plans` | Monthly plans, Finance | timetable | `frontend/src/pages/staff/finance/MonthlyPlansPage.tsx` |
| `/finance/company-billing` | Company billing, Finance | ribbons | `frontend/src/pages/staff/finance/CompanyBillingPage.tsx` |
| `/finance/subscriptions` | Subscriptions, Finance | coins | `frontend/src/pages/console/SubscriptionsPage.tsx` |
| `/finance/wallets` | Token wallets, Finance | coins | `frontend/src/pages/console/b2c/AdminWalletPage.tsx` |
| `/finance/bundles` | Course bundles, Finance | ribbons | `frontend/src/pages/console/b2c/AdminPackagesPage.tsx` |
| `/finance/pricing` | Pricing, Finance | coins | `frontend/src/pages/console/PricingPage.tsx` |
| `/finance/promotions` | Promotions, Finance | coins | `frontend/src/pages/console/PromotionsPage.tsx` |
| `/finance/token-pricing` | Token pricing, Finance | coins | `frontend/src/pages/console/b2c/TokenPricingPage.tsx` |
| `/finance/commissions` | Commissions, Finance | coins | `frontend/src/pages/console/CommissionsPage.tsx` |
| `/finance/payouts` | Payouts, Finance | coins | `frontend/src/pages/console/PayoutsPage.tsx` |
| `/finance/reports` | Reports, Finance | chartgrid | `frontend/src/pages/console/ReportsPage.tsx` |
| `/finance/company-packages` | Company packages, Finance | seats | `frontend/src/pages/console/corporate/CorporatePackagesPage.tsx` |
| `/finance/refunds` | Refunds and departures, Finance | ribbons | `frontend/src/pages/console/corporate/CorporateCasesPage.tsx` |
| `/finance` | Overview, Finance | area default | `frontend/src/pages/staff/finance/FinanceOverviewPage.tsx` |

## Staff area: Support (/support-desk)

| Address | Page title | Artwork | Source file |
|---|---|---|---|
| `/support-desk/tickets` | Tickets, Support | bubbles | `frontend/src/pages/staff/support/SupportPages.tsx` |
| `/support-desk/reviews` | Reviews and reports, Support | stamp | `frontend/src/pages/console/ReviewsPage.tsx` |
| `/support-desk/messages` | Messages and announcements, Support | signal | `frontend/src/pages/staff/support/SupportPages.tsx` |
| `/support-desk/help` | Knowledge base, Support | notebook | `frontend/src/pages/staff/support/KnowledgeBasePage.tsx` |
| `/support-desk` | Support | area default | `frontend/src/pages/staff/support/SupportPages.tsx` |

## Staff area: Admin console (/console)

| Address | Page title | Artwork | Source file |
|---|---|---|---|
| `/console/settings` | Settings, Admin console | dials | `frontend/src/pages/console/SettingsPage.tsx` |
| `/console/integrations` | Integrations, Admin console | circuit | `frontend/src/pages/staff/admin/AdminPages.tsx` |
| `/console/audit` | Audit log, Admin console | area default | `frontend/src/pages/console/AuditPage.tsx` |
| `/console/inclusion/results` | Inclusion results, Admin console | spectrum | `frontend/src/pages/console/inclusion/InclusionResultsPage.tsx` |
| `/console/inclusion/questions` | Inclusion questions, Admin console | spectrum | `frontend/src/pages/console/inclusion/InclusionQuestionsPage.tsx` |
| `/console` | Admin console | area default | `frontend/src/pages/staff/StaffAreaShell.tsx` |
