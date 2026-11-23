# Pasty CONTENT (حالة الأسئلة)

آخر تحديث: 2026-11-17 (قبل أي رفع حقيقي)

## الحالة المعروفة
- Cambridge 0610: 21 توبيك، أسئلة تجريبية فقط (PASTY-SAMPLE-1 إلى 6)
- Edexcel 4BI1: 16 توبيك (CH01 إلى CH16)، أسئلة تجريبية فقط (PASTY-SAMPLE-E1 إلى E3)
- شابتر 1 فاضي تقريباً في المنهجين

## الهدف قبل التجربة مع الطلاب
- شابتر 1 كامل لكل منهج: 30 MCQ على الأقل
- 2 إلى 3 شابترات بـ 20 إلى 30 سؤال لكل واحد
- ورقة كاملة واحدة على الأقل لكل منهج

## سجل الرفع
| التاريخ | المنهج | التوبيك | عدد الأسئلة المضافة | بواسطة | ملاحظات |
|---|---|---|---|---|---|
| (لسه ما اتسجلش) | | | | | |

## الاستعلام (شغّله في Supabase وانسخ النتيجة هنا)
```sql
select t.board, t.code, t.title,
       count(q.id) as total,
       count(q.id) filter (where q.is_published) as published
  from public.topics t
  left join public.questions q on q.topic_id = t.id
 group by t.board, t.code, t.title, t.sort_order
 order by t.board, t.sort_order;
```

## تنبيه قبل الإطلاق
- امسح الأسئلة التجريبية: `delete from questions where source_code like 'PASTY-SAMPLE%';`
- حقوق نشر الأسئلة الرسمية (Cambridge / Pearson): اتأكد قبل النشر.
