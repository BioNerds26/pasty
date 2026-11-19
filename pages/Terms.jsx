import LegalPage, { Contact, List, P, Section, operator } from "../components/LegalPage";

// TODO: legal review before commercial launch
// Plain-language terms of use. It only describes what the app really does today.
export default function Terms() {
  const who = operator();
  return (
    <LegalPage
      titleAr="الشروط والأحكام"
      titleEn="Terms of Use"
      ar={
        <>
          <P>باستخدامك Pasty بتوافق على الشروط دي. {who} هي الجهة اللي بتشغّل Pasty. آخر تحديث: نوفمبر 2026.</P>
          <Section title="المحتوى">
            <P>Pasty أداة تدريب على أسئلة امتحانات IGCSE وO-Level في الأحياء. المحتوى للمذاكرة والتدريب بس، ومش بيضمن درجة معينة في الامتحان.</P>
          </Section>
          <Section title="الاشتراك والدفع">
            <List items={["الاشتراك بيدّيك وصول لفترة محددة حسب الباقة اللي اخترتها (شهر، 3 شهور، أو سيشن كامل).", "الدفع يدوي بفودافون كاش أو إنستاباي، وبتبعت إيصال التحويل على واتساب.", "بنفعّل الاشتراك يدوياً بعد التأكد من التحويل.", "مفيش تجديد تلقائي: الاشتراك بينتهي في تاريخه، ولو عايز تكمل بتجدد بنفسك."]} />
          </Section>
          <Section title="الاستخدام المسموح">
            <List items={["الحساب شخصي، متشاركش بياناتك مع حد.", "ممنوع نسخ الأسئلة أو الفيديوهات أو إعادة نشرها أو بيعها.", "ممنوع محاولة اختراق الموقع أو التلاعب في الاشتراك."]} />
          </Section>
          <Section title="الطلاب القُصّر">
            <P>الطلاب تحت 18 سنة لازم يستخدموا Pasty بعلم ولي أمرهم.</P>
          </Section>
          <Section title="الخصوصية">
            <P>اقرأ سياسة الخصوصية لمعرفة بياناتك بتتعامل إزاي.</P>
          </Section>
          <Section title="للتواصل">
            <Contact ar />
          </Section>
        </>
      }
      en={
        <>
          <P>By using Pasty you agree to these terms. {who} runs Pasty. Last updated: November 2026.</P>
          <Section title="Content">
            <P>Pasty is a practice tool for IGCSE and O-Level Biology exam questions. The content is for study and practice only and does not guarantee any exam result.</P>
          </Section>
          <Section title="Subscriptions and payment">
            <List items={["A subscription gives you access for a set period depending on the plan you choose (1 month, 3 months or a full session).", "Payment is manual by Vodafone Cash or InstaPay, and you send the transfer receipt on WhatsApp.", "We activate the subscription by hand after confirming the transfer.", "There is no automatic renewal: access ends on its end date and you renew yourself if you want to continue."]} />
          </Section>
          <Section title="Acceptable use">
            <List items={["Your account is personal: do not share your login.", "Do not copy, republish or resell the questions or videos.", "Do not try to break into the site or tamper with subscriptions."]} />
          </Section>
          <Section title="Students are minors">
            <P>Students under 18 should use Pasty with a parent's knowledge.</P>
          </Section>
          <Section title="Privacy">
            <P>Read the Privacy Policy to see how your data is handled.</P>
          </Section>
          <Section title="Contact">
            <Contact />
          </Section>
        </>
      }
    />
  );
}
