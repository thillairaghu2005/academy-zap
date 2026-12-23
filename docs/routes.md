# Route map

The 113 pages in the Zapsters blueprint. Batch is the Phase 1 design batch the page belongs to.
A row can cover more than one route.

- **built** (35): the route exists today; its UI is replaced in Phase 1.
- **extend** (7): the route exists but is missing planned features.
- **new** (71): no route yet.

Courses are published by Zapsters staff only: no outside instructors, seller flows or revenue share.

## Public site (batch 1)

| Page | Route | Status | Priority | What it must do |
|---|---|---|---|---|
| Home | `/` | built | MVP | Hero by goal (security, backend, systems), featured paths, real platform numbers, and sections arranged from the CMS. |
| Course catalog | `/courses` | extend | MVP | Search and filters for format (video, reading, lab), level, duration, price and language. Mark free-preview lessons. Sort by popularity, rating and newest. |
| Course detail | `/courses/[id]` | extend | MVP | Syllabus with a format icon and length per lesson, one free preview lesson, outcomes, who it's for, instructor, reviews, FAQ, price with EMI, and a GST-inclusive total. |
| Learning paths | `/learning-paths` | built | MVP | Role-based paths (SOC analyst, backend engineer) with total hours and the credential earned. |
| Learning path detail | `/learning-paths/[id]` | built | MVP | Ordered courses, a skills map, estimated weeks at your pace, and one button to start the path. |
| Pricing | `/pricing` | built | MVP | Monthly/annual toggle, INR or USD by region, GST shown, a team plan, and a plain refund promise. |
| FAQ | `/faq` | built | MVP | Editable from the CMS. |
| Credential verify (public) | `/rank/verify/[id]` | built | MVP | Anyone can check a signed credential. Add a share-to-LinkedIn link. |
| About & contact | `/about`, `/contact` | new | MVP | Who runs this, a business address, and a support email shown as text. Payment gateway onboarding usually checks for these pages. |
| Refund & cancellation policy | `/legal/refunds` | new | MVP | Refund window, pro-rating and how to request one. Sits next to the existing privacy and terms pages. |
| Privacy & terms | `/legal/*` | built | MVP | Existing pages. |
| For teams | `/teams` | new | Next | Seat pricing, bulk enrolment, invoices with GSTIN, and a request-a-quote form. |
| Blog | `/blog`, `/blog/[slug]` | new | Next | SEO articles managed in the CMS, each linking to a related course. |
| Help center | `/help` | new | Next | Searchable how-to articles that answer billing and access questions before a ticket is raised. |
| Internships | `/internships` | new | Next | Open programs with role, duration, stipend or unpaid, skills needed, the courses that prepare you, and an apply button. |
| Thank you / offline | `/thank-you`, `/offline` | built | MVP | Post-purchase page and offline fallback. |

## Sign-up & onboarding (batch 2)

| Page | Route | Status | Priority | What it must do |
|---|---|---|---|---|
| Log in | `/login` | built | MVP | Email, Google and phone OTP sign-in. |
| Register | `/register` | built | MVP | Asks for as little as possible, with the plan carried over from pricing. |
| Forgot / reset password | `/reset` | new | MVP | Email link that expires, plus a rate limit. |
| Verify email or phone | `/verify` | new | MVP | OTP screen, needed before checkout. |
| Onboarding quiz | `/onboarding` | new | MVP | Goal, current level, hours per week and preferred format (watch or read). Ends on a recommended path and a first lesson. |

## Learner home (batch 3)

| Page | Route | Status | Priority | What it must do |
|---|---|---|---|---|
| Dashboard | `/dashboard` | extend | MVP | A one-tap resume card first, then the weekly goal, streak, reviews due, upcoming live sessions and recommended next lesson. |
| My learning | `/my-learning` | new | MVP | Every enrolled course and path with progress, plus tabs for finished, archived and downloaded. |
| Saved | `/saved` | built | Next | Bookmarked courses and lessons. |
| Notes & highlights | `/notes` | new | Next | All notes across courses, each linked back to the video timestamp or paragraph. Searchable and exportable. |
| Calendar | `/calendar` | new | Next | Live sessions, assessment deadlines and a study plan, with add-to-calendar. |
| Notifications | `/notifications` | new | MVP | Replies, grades, renewals and live reminders, with per-type mute. |
| Rank & badges | `/rank`, `/rank/badges` | built | Next | XP ledger view and earned badges. |
| Certificates | `/certificates` | new | MVP | Every earned certificate in one place, with download, share and the verify link. |
| Global search | `Cmd/Ctrl + K` | new | Next | Jump to any course, lesson, problem or setting. |

## Learning & practice (batch 4)

| Page | Route | Status | Priority | What it must do |
|---|---|---|---|---|
| Lesson player | `/courses/[id]/learn` | extend | MVP | One player for every lesson type. Video: speed, captions, clickable transcript, chapters, resume. Reading: progress and time left. A video/reading switch on the same lesson, notes at the timestamp, keyboard shortcuts, next lesson. |
| AI tutor panel | inside player | new | Next | Answers grounded in this course's content, a quiz-me mode that asks questions back, and hand-off to a mentor when it's unsure. |
| Lesson Q&A | inside player | new | Next | Threads per lesson, an instructor-answered badge, and upvotes. |
| Assessments | `/assessments`, `/assessments/[id]` | built | MVP | Exam blueprints with domain weighting. |
| Assessment attempt | `/assessments/[id]/attempt/[attemptId]` | built | MVP | Timed attempt, autosave, flag for review. |
| Results & review | `/assessments/[id]/attempt/[attemptId]/result` | new | MVP | Score by domain, wrong answers with rationale, a retake rule, and what to study next. |
| Labs | `/labs`, `/labs/[id]` | built | MVP | Browser terminal labs with automatic checks. |
| Lab session & notebook | `/labs/[id]/session/[sessionId]`, `/labs/[id]/notebook` | built | MVP | Live lab with saved progress. |
| Code judge | `/judge`, `/judge/[id]` | built | MVP | Problems with a Monaco editor and test verdicts. |
| Contests | `/judge/contests/[id]` | built | Next | Timed rounds with a scoreboard. |
| Challenges | `/challenges`, `/challenges/[id]` | built | Next | Standalone practice tasks. |
| Mock interviews | `/interviews` | built | Later | Interview practice. |
| Offline course | `/offline/course/[id]` | built | Next | Downloaded readings and audio-only lessons for low bandwidth. |

## Community & mentors (batch 6)

| Page | Route | Status | Priority | What it must do |
|---|---|---|---|---|
| Guilds | `/guilds` | built | Next | Study groups by topic. |
| Mentors | `/mentors`, `/mentors/[id]` | built | Next | Mentor profiles. |
| Book a mentor | `/mentors/[id]/book` | new | Next | Pick a slot, pay, then get a calendar invite and a join link. |
| Live session room | `/live/[id]` | new | Later | Cohort class with chat and a recording that lands back in the course. |
| Public profile | `/u/[handle]` | new | Next | Portfolio of credentials, solved problems and labs to share with employers. |

## Internships (intern side) (batch 6)

| Page | Route | Status | Priority | What it must do |
|---|---|---|---|---|
| Internship detail & apply | `/internships/[id]` | new | Next | Role, weekly hours, start date, what you'll build. The application form takes a résumé, links and a short screening task, which can be a judge problem or lab, scored automatically. |
| My applications | `/internships/applications` | new | Next | Status of each one (applied, shortlisted, interview, offer, rejected), with next steps and dates. |
| Internship workspace | `/internship/[id]` | new | Next | Home for an active intern: this week's tasks, deadlines, announcements, mentor, progress toward completion. |
| Task board | `/internship/[id]/tasks` | new | Next | Assigned tasks as To do, In progress, In review, Done, each with a due date and priority. Filter by week or milestone. |
| Task detail & submission | `/internship/[id]/tasks/[taskId]` | new | Next | Brief, attached resources, acceptance criteria, then submit a repo link, file, URL or write-up. Automated checks run first. Then mentor review with comments; resubmit until approved. |
| Resources | `/internship/[id]/resources` | new | Next | Docs, files, links, recordings and required courses shared by the mentor, grouped by week. Pinned items come first. |
| Check-ins | `/internship/[id]/checkins` | new | Next | Weekly update: what I did, what's next, blockers. The mentor replies in the thread. Doubles as an attendance record. |
| Feedback & evaluation | `/internship/[id]/feedback` | new | Next | Mid-term and final evaluations by rubric, mentor comments, and the intern's self-review. |
| Completion letter | `/internship/[id]/certificate` | new | Next | Signed completion certificate and letter, issued only when every required task is approved. Verifiable at the same public link as course credentials. |

## Checkout & billing (batch 5)

| Page | Route | Status | Priority | What it must do |
|---|---|---|---|---|
| Cart | `/cart` | built | MVP | Line items, coupon field, GST breakdown. |
| Checkout | `/checkout`, `/checkout/[id]` | built | MVP | Gateway picked by region: UPI first in India, cards abroad. Shows the confirmation state from the webhook. |
| Billing details | `/checkout/billing` | built | MVP | Billing name and address, plus an optional GSTIN for business invoices. |
| Orders & invoices | `/account/orders` | new | MVP | Every payment with a downloadable GST invoice PDF. |
| Manage subscription | `/account/subscription` | new | MVP | Renewal date, change plan, pause, cancel, update payment method. No support email needed. |
| Request refund | `/account/orders/[id]/refund` | new | MVP | Self-serve within the window, with a reason picker and status tracking. |
| Redeem / gift | `/redeem` | new | Later | Gift codes and team-issued access codes. |

## Account & support (batch 5)

| Page | Route | Status | Priority | What it must do |
|---|---|---|---|---|
| Profile | `/profile` | built | MVP | Name, photo, headline, links. |
| Settings | `/settings` | new | MVP | Account, security (password, 2FA, active sessions), notification preferences. |
| Learning preferences | `/settings/learning` | new | MVP | Default format, playback speed, captions on, font size, reduced motion. |
| Privacy & data | `/settings/privacy` | new | MVP | Export my data, delete my account. |
| Support tickets | `/support`, `/support/new`, `/support/[ticketId]` | built | MVP | Ticket list and threads. Link order details into new tickets automatically. |

## Content studio (staff only) (batch 7)

| Page | Route | Status | Priority | What it must do |
|---|---|---|---|---|
| Studio home | `/instructor` | extend | MVP | Staff only: my courses, drafts, items awaiting review, unanswered questions. Learners never see a create-course button. |
| Course builder | `/instructor/courses/[id]` | new | MVP | Sections and lessons of any type (video, reading, quiz, lab, judge problem, assignment, live). Drag to reorder, bulk upload, preview as a learner, submit for the two-person review. Only staff accounts can open it. |
| Video upload | inside builder | new | MVP | Upload with processing status, auto captions, chapter markers and thumbnail. |
| Quiz & assessment builder | inside builder | new | MVP | Question bank, explanations per answer, domain tags, randomisation. |
| Learner Q&A inbox | `/instructor/questions` | new | Next | Every unanswered question across courses, oldest first. |
| Course analytics | `/instructor/analytics` | new | Next | Enrolments, completion funnel, the lesson where people drop off, video retention, quiz items most often wrong. |
| Announcements | `/instructor/announcements` | new | Next | Message everyone enrolled in a course. |

## Admin: content & CMS (batch 8)

| Page | Route | Status | Priority | What it must do |
|---|---|---|---|---|
| Courses | `/admin/courses`, `/admin/courses/new`, `/admin/courses/[courseId]/edit` | built | MVP | Create and edit courses. |
| Curriculum | `/admin/curriculum` | built | MVP | Path and syllabus structure. |
| Labs & problems | `/admin/labs`, `/admin/problems` | built | MVP | Practice content management. |
| Reviews moderation | `/admin/reviews` | built | MVP | Approve and reply to course reviews, plus the two-person publish rule. |
| Site pages (CMS) | `/admin/cms/pages` | new | MVP | Edit home, pricing and landing sections as blocks: hero, course rail, FAQ, banner. Includes navigation and footer, with draft and publish. |
| Media library | `/admin/cms/media` | new | MVP | Images, PDFs and video with alt text, used everywhere. |
| Blog & help articles | `/admin/cms/posts` | new | Next | Posts and help articles with categories and scheduling. |
| SEO & redirects | `/admin/cms/seo` | new | Next | Titles, descriptions, social images, sitemap, 301s. |
| Email templates | `/admin/cms/emails` | new | Next | Welcome, receipt, renewal, failed payment, certificate. |

## Admin: internships (batch 8)

| Page | Route | Status | Priority | What it must do |
|---|---|---|---|---|
| Programs | `/admin/internships` | new | Next | Create a program: role, cohort dates, seats, stipend, mentors, required courses, milestones. Duplicate last term's program. |
| Applications pipeline | `/admin/internships/[id]/applications` | new | Next | Kanban of applicants with screening-task scores, notes and ratings. Bulk shortlist, reject or invite to interview, with emails sent automatically. |
| Interns & cohorts | `/admin/internships/[id]/interns` | new | Next | Everyone in a cohort with % tasks approved, overdue count, last check-in and an at-risk flag. |
| Task templates & assignment | `/admin/internships/[id]/tasks` | new | Next | Reusable task library with brief, resources, checks, rubric and due-date offset. Assign to one intern, a group or the whole cohort, staggered by week. |
| Review queue | `/admin/internships/review` | new | Next | Submissions waiting for review, oldest first, with auto-check results next to the work. Approve, request changes, or score against the rubric. |
| Completion rules | `/admin/internships/[id]/completion` | new | Next | What counts as done: required tasks approved, minimum check-ins, final evaluation score, required courses finished. Certificates issue automatically when all are met. |
| Resource library | `/admin/internships/[id]/resources` | new | Next | Upload once, share with a program, cohort or single intern, and control visibility by week. |
| Internship reports | `/admin/internships/[id]/reports` | new | Later | Completion rate, average review turnaround, task difficulty, intern-to-hire conversion. Export for colleges asking for proof. |

## Admin: customers (batch 8)

| Page | Route | Status | Priority | What it must do |
|---|---|---|---|---|
| Users | `/admin/users` | extend | MVP | Filters (plan, status, last active, spend), bulk enrol, tag and export. |
| Customer record | `/admin/users/[id]` | new | MVP | Profile, enrolments and progress, orders, payments, refunds, tickets, XP ledger and staff notes. Grant access manually and log in as the user, with every action audited. |
| Support queue | `/admin/support`, `/admin/support/[ticketId]` | built | MVP | Tickets with internal notes. Link each one to the customer record. |
| Segments & tags | `/admin/segments` | new | Next | Saved filters, such as "paid, inactive 14 days", for emails and offers. |
| Organizations & seats | `/admin/organizations` | new | Next | Team accounts, seat counts, managers, invoices. |
| Bulk import | `/admin/users/import` | new | Next | CSV import with enrolment and group assignment. |

## Admin: payments (batch 8)

| Page | Route | Status | Priority | What it must do |
|---|---|---|---|---|
| Orders | `/admin/orders` | built | MVP | All orders. |
| Payments & webhooks | `/admin/payments` | new | MVP | Gateway transactions, webhook log with retry, and a daily reconciliation against orders. |
| Refunds | `/admin/refunds` | new | MVP | Queue with approve, deny or partial, reason, and gateway refund status. |
| Plans & prices | `/admin/plans` | new | MVP | Products, plans, regional prices, tax-inclusive or not, trial length. |
| Coupons & offers | `/admin/coupons` | new | MVP | Percent or fixed amount, per course or plan, usage limits, expiry, referral codes. |
| Subscriptions | `/admin/subscriptions` | new | MVP | Active, past-due and cancelled. Failed renewals get retries and emails. |
| Invoices & GST | `/admin/invoices` | new | MVP | Sequential invoice numbers, GSTIN, export for filing. |
| Gateway settings | `/admin/settings/payments` | new | MVP | Razorpay and Stripe keys kept on the server, webhook secrets, test mode switch. |

## Admin: platform (batch 8)

| Page | Route | Status | Priority | What it must do |
|---|---|---|---|---|
| Analytics | `/admin/analytics` | extend | MVP | Add revenue, MRR, churn, checkout funnel, completion by course, signup-to-first-lesson time. |
| Audit log | `/admin/audit` | built | MVP | Ledger and admin actions. |
| Roles & permissions | `/admin/roles` | new | MVP | Admin, content author, reviewer, internship mentor, support, finance. All are staff accounts, and each sees only their own pages. Publishing is never open to learners. |
| Integrations | `/admin/settings` | new | Next | Email provider, video host, analytics, SSO. |
| Broadcasts | `/admin/broadcasts` | new | Next | In-app and email announcements to a segment. |
| Feature flags | `/admin/flags` | new | Later | Roll a feature out to a share of users. |

`/admin` (the admin overview) exists today but is not one of the blueprint's rows; it is redesigned with batch 8.
