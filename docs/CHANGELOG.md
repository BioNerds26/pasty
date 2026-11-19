## 2026-11-19 | Claude #1 (code)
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
