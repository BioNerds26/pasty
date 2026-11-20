## 2026-11-20 | Claude #1 (code)
- Changes: Stage 12 admin navigation. New "AI grading" tab at the end of the Admin panel tab bar (src/pages/admin/Admin.jsx); it opens /admin/ai-grading via useNavigate and is never the selected tab. No other file or feature changed.## 2026-11-19 | Claude #1 (code)
- Changes: Stage 11 Part 3B frontend (SQL 2026-11-19_05 already applied by the owner). New src/lib/orders.js: useSubscriptionPlans (subscription_plans, falls back to plan.js), useOrderQuote (quote_order, debounced, stale answers ignored), createOrder / cancelOrder / fetchWallet / useWallet (create_subscription_order, cancel_my_order, my_referral_wallet; an event keeps Profile, Billing and the pop-up in sync), orderWhatsAppUrl.
- Changes: UpgradeModal rewritten as plan -> optional invite code (pre-filled from profile.referred_by) -> live price breakdown (list, friend discount, credit, final, 50 EGP floor, bilingual code_ok / code_invalid / code_own hints) -> "Create Order / اشترك الآن" -> payment view (6-character ref, exact amount, Vodafone Cash, InstaPay, WhatsApp with username, plan, price and ref, Cancel Order). A student with a pending order lands on the payment view. Billing shows a pending-order notice.
- Changes: WelcomeModal (new, rendered in Dashboard) when profiles.onboarding_done === false; closing or finishing calls mark_onboarding_done and patches the local profile. auth.jsx now selects onboarding_done.
- Changes: ReferralCard shows the wallet (available / reserved credit, confirmed friends, reward and 50 EGP floor note) and a pending-order banner with Cancel Order. Admin gets an Orders tab (components/admin/OrdersManager.jsx: filter pills, full order details, Confirm Payment / Cancel Order with confirm prompts, pending badge). ParentPublicReport shows the pending order (plan, amount, ref) with the payment numbers when !is_pro. PracticeSession question pills no longer clip at 375px (padding for the ring, min-w-0, shrink-0, active pill scrolls into view).
- Decisions: Dashboard Phase 1-3 work kept as is. subscription_plans is read without an "active" filter (only the listed columns are selected; rely on its RLS/policy). Credit line in the quote is credit_applied, or list - friend - final when it is absent, so the lines always add up to final_price. Cancel prompts use window.confirm.
- Status: all edited files parse with esbuild; quote maths and order helpers tested in node with stubs. NOT verified: vite build, a browser run, or the live RPCs (field names follow the request; the Part 3B SQL file is not in the repo).

## 2026-11-19 | Claude #1 (code)
- Changes: Dashboard Phase 1. Removed the "Parent report" button and the exam-board pill from the Dashboard header (Parent report is still in Profile > More). The invite-code card is no longer a Dashboard "next step" (useNextStep in NextStepCard.jsx now returns only "challenge" | "parent" | null); ReferralCard now sits right under the Subscription card on /profile, above the recovery-email card, and its code wraps on narrow phones.
- Changes: Dashboard Phase 2. New src/lib/greeting.js: 56 rotating Arabic greetings (useGreetingIndex keeps one pick per visit in sessionStorage key pasty_greeting_idx; greetingText fills {name} with the first name). Dashboard order is now greeting, next action (resume / challenge / parent / free-plan banner), "This week" bar chart, KPI cards, then Chapter mastery + Quick actions side by side. DashboardSkeleton follows the same order.
- Changes: Dashboard Phase 3. Quick actions removed from the Dashboard (QuickActions.jsx deleted) and moved to /revision as RevisionActions.jsx (same /practice/session?mode=wrong query and missedCount, plus /bookmarks). New shared TodayTasksCard.jsx ("مهام النهاردة" = day 1 of the plan only) fed by buildTodayTasks() in lib/planner.js; shown on /revision above the weakest chapters and 7-day plan, and at the bottom of the Dashboard (after KPIs and Chapter mastery). Chapter mastery is now full width.
- Decisions: referral data untouched (profile.referral_code / referred_by still loaded in auth.jsx, set_my_referral, Signup field, admin columns) for Stage 3B. Component stays .jsx (project has no TypeScript). Only src/ edited, supabase/src/ left alone. The weekly chart is hidden for students with zero attempts (the empty state covers them). If a name is missing, "يا {name}" is dropped from the phrase.
- Status: all edited files parse with esbuild; greeting helper tested in node (56 phrases identical to the request, stable per visit, storage errors handled). NOT verified: vite build and a browser run (no node_modules / no network in this session).

## 2026-11-19 | Claude #1 (code)
- Changes: Stage 11 Part 3A. New migration supabase/migrations/2026-11-19_04_stage11-part3a.sql: login_lookup_attempts (RLS on, no grants) and login_email_for(text) (SECURITY DEFINER, anon + authenticated; "@" returns the email unchanged; unknown username returns no-such-user@invalid.invalid; 10 lookups per username and 60 per address in 10 minutes, then 'Too many attempts' / 54000).
- Changes: Signup has one Email field (blur and submit validation, bilingual errors). Login is one "Username or email" box using signInWithIdentifier in auth.jsx; the synthetic-email derivation is gone from the login path. New public page /forgot-password (email, 6-digit code, new password; 60 s resend cooldown; other sessions signed out). Profile has an email card (legacy "Add a recovery email", others read-only with "Change email"). The admin Reset password modal has a helper line. username.js has isValidEmail, normalizeEmail and isSyntheticEmail. New docs/AUTH-EMAIL-SETUP.md.
- Decisions: migration numbered _04 because the Part 2B _03 file is missing from the repo; cf-connecting-ip is preferred over x-forwarded-for; a "wait N seconds" reply on step 1 is treated as success so the page never reveals whether an email exists; other non-rate-limit send errors also look like success; handle_new_user and admin_reset_password untouched; no new packages.
- Status: SQL tested on scratch Postgres 16 (tests A to I, idempotent re-run). All files bundle with esbuild. NOT verified: vite build, browser run, real email delivery, Supabase 429 wording, email change with Confirm email off, cf-connecting-ip in request.headers.## 2026-11-19 | Claude #1 (code)
- Stage 10 Part 2B: parent invitation funnel. Migration 2026-11-18_03 adds parent_report_shares (RLS, admin read only) and the RPCs create_parent_share, get_parent_report (anon, no PII, atomic view count), mark_parent_share_sent, revoke_parent_share, my_parent_share, admin_parent_leads.
- New: ParentInviteModal + ParentInviteProvider, public /p/:token page (own shell, noindex), /welcome-challenge (5 questions), referral UI (?ref= capture, Signup field, Profile card), Profile "parent link" card, Dashboard next-step card, /privacy and /terms, admin "Parent links" tab, public/_headers for /p/*, lib/site.js constants.
- Changed: auth.jsx (guest migration → set_my_referral → guestSettled), GuestRoute post-login redirect, Login, Signup (consent checkbox + consent_version), Footer, UpgradeModal ("Ask your parent to pay"), App, main, Dashboard, Profile, Admin, StudentsManager (invite code / referred by).
- Decisions: same token kept while a share is active; my_parent_share() added; WhatsApp send is an <a target=_blank>; challenge with no questions is not marked complete; no new packages; handle_new_user, protect_profile_columns and growth-funnel.sql untouched.
- Status: SQL tested on scratch Postgres 16 (tests A–I, idempotent re-run); all files parse and bundle with esbuild. NOT verified: vite build, browser run, Cloudflare _headers, real-DB assumptions. Fill lib/site.js and get legal review before launch.## 2026-11-18 | Claude #1 (code)
- Changes: Stage 10 Part 2A. New migration supabase/migrations/2026-11-18_02_stage10-part2a.sql: topics.is_free_topic (backfilled once: chapter 1, top level), is_trial_topic() now reads it (same signature, student policy untouched), admin_set_topic_free() RPC (admins only), anon read-only SELECT policies on questions (published + free topic) and topics (free only).
- Changes: Admin "Free topics" tab (FreeTopics.jsx). FREE_TRIAL_CHAPTER removed from plan.js and from Home, Dashboard, Billing, PracticeSetup and PracticeSession; they use the flag via src/lib/freeTopics.js.
- Changes: Guest practice at /try (GuestPractice.jsx): up to 20 random free MCQs, Tutor mode via QuestionCard (new guest prop), progress in localStorage pasty_guest_v1, resume after reload, 14-day expiry, results screen with Arabic and English signup invite. Home hero is now "Practice for free · no account needed" with the two board buttons.
- Changes: Signup preselects board (query string or guest storage) and shows "Your N answers will be saved". src/lib/guest.js migrateGuestAnswers() saves answers after signup/login and updates Dashboard stats.
- Status: SQL applied, deployed to main, ready for live test and Part 2B.# Pasty CHANGELOG

اكتب هنا أي تغيير يعمله أي حساب Claude، من الأقدم للأحدث (الأحدث في الآخر).
الصيغة: التاريخ | Claude رقم (الدور) ثم البنود.

---

## 2026-11-17 | Claude #2 (التخطيط)
- أنشأ PASTY-MASTER.md
- القرار: Full Session = 1800 جنيه (كانت 2000)
- القرار: InstaPay = 01114844797 مضاف لنافذة الترقية
- القرار: اللوجو الأزرق (asdfasdf.jpeg) هو المعتمد
- الحالة: stage10-part1 مكتوب ومرفوع على branch، لسه ما اتدمجش على main
- الحالة: برومبت 2 محتاج يتكتب من جديد على فلو الزائر الجديد
- مفتوح: قرار Edexcel المجاني (3 توبيكات كاملة ولا توبيك 1 + أسئلة محدودة)

## 2026-11-17 | Claude #1 (الكود، حسب ما انت بلغت)
- Stage 10 part 1: PWA (manifest, sw.js, usePWAInstall, OfflineBanner, ErrorBoundary)
- SQL: stage10-part1.sql (3 أعمدة + set_my_referral + complete_challenge)
- الحالة: مكتوب، محتاج تأكيد إن الـ SQL اتشغّل في Supabase
