import LegalPage, { Contact, List, P, Section, operator } from "../components/LegalPage";

// TODO: legal review before commercial launch
// Plain-language privacy notice. It only describes what the app really does today.
export default function Privacy() {
  const who = operator();
  return (
    <LegalPage
      titleAr="سياسة الخصوصية"
      titleEn="Privacy Policy"
      ar={
        <>
          <P>بنشرح هنا ببساطة بياناتك بتتعامل إزاي على Pasty. {who} هي الجهة اللي بتشغّل Pasty. آخر تحديث: نوفمبر 2026.</P>
          <Section title="البيانات اللي بنجمعها">
            <List items={["الاسم الكامل واسم المستخدم", "رقم واتساب الطالب ورقم واتساب ولي الأمر", "المدرسة والسنة الدراسية والمنهج (Cambridge أو Edexcel)", "إجاباتك على الأسئلة ونتايجك وإحصائياتك", "بيانات الاشتراك (الباقة وتاريخ انتهائها)"]} />
            <P>كل البيانات دي متخزنة على Supabase. مش بنخزن بيانات كروت دفع.</P>
          </Section>
          <Section title="استخدام البيانات">
            <P>بنستخدمها عشان نشغّل حسابك، نحسب تقدمك ونبني خطة المذاكرة، ونفعّل الاشتراك. مش بنبيع بياناتك لأي حد.</P>
          </Section>
          <Section title="رابط تقرير ولي الأمر">
            <P>لما الطالب يضغط "ابعت على واتساب"، بيتعمل رابط خاص فيه تقرير بنتايجه وخطة مذاكرة. أي حد معاه الرابط يقدر يشوف التقرير من غير تسجيل دخول. التقرير مفيهوش رقم تليفون ولا اسم مستخدم ولا المدرسة، وبيظهر فيه الاسم الأول بس. الرابط بينتهي بعد 30 يوم، والطالب يقدر يوقف المشاركة في أي وقت من صفحة الحساب (Profile)، والرابط القديم بيقف فوراً.</P>
          </Section>
          <Section title="الدفع">
            <P>الدفع بيتم يدوياً بفودافون كاش أو إنستاباي، وإيصال التحويل بيتبعت على واتساب. Pasty مش بتخزن أي بيانات كروت.</P>
          </Section>
          <Section title="الطلاب القُصّر">
            <P>أغلب الطلاب تحت 18 سنة، فلازم يستخدموا Pasty بعلم ولي أمرهم.</P>
          </Section>
          <Section title="حذف بياناتك">
            <P>تقدر تطلب حذف حسابك وبياناتك في أي وقت عن طريق التواصل معانا:</P>
            <Contact ar />
          </Section>
        </>
      }
      en={
        <>
          <P>This explains in plain words how your data is handled on Pasty. {who} runs Pasty. Last updated: November 2026.</P>
          <Section title="What we collect">
            <List items={["Full name and username", "The student's WhatsApp number and the parent's WhatsApp number", "School, school year and exam board (Cambridge or Edexcel)", "Your answers, results and statistics", "Subscription details (plan and end date)"]} />
            <P>All of this is stored in Supabase. Pasty does not store any card data.</P>
          </Section>
          <Section title="How we use it">
            <P>To run your account, calculate your progress and study plan, and activate your subscription. We do not sell your data.</P>
          </Section>
          <Section title="The parent report link">
            <P>When a student presses "Send on WhatsApp", a private link is created that shows a report of their results and a study plan. Anyone who has the link can open the report without logging in. The report never shows a phone number, username or school, only the first name. The link expires after 30 days, and the student can stop sharing at any time from Profile; the old link then stops working immediately.</P>
          </Section>
          <Section title="Payments">
            <P>Payments are made manually by Vodafone Cash or InstaPay and the receipt is sent on WhatsApp. Pasty does not store card data.</P>
          </Section>
          <Section title="Students are minors">
            <P>Most students are under 18, so they should use Pasty with a parent's knowledge.</P>
          </Section>
          <Section title="Deleting your data">
            <P>You can ask us to delete your account and data at any time by contacting us:</P>
            <Contact />
          </Section>
        </>
      }
    />
  );
}
