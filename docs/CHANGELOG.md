## 2026-11-18 | Claude #1 (code)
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
