import type { Lang } from "./articles";

type L<T> = Record<Lang, T>;

/**
 * Printable checklists ("Resource downloads"). Each item follows a real step in Clinicsy;
 * the page prints cleanly and saves as PDF from the browser's print dialog.
 */
export type Checklist = {
  id: string;
  title: L<string>;
  intro: L<string>;
  groups: L<{ h: string; items: string[] }[]>;
};

export const checklists: Checklist[] = [
  {
    id: "before-setup",
    title: { en: "Before your setup", de: "Vor der Einrichtung", ar: "قبل الإعداد" },
    intro: {
      en: "What to have ready before you set up Clinicsy, so the setup takes one sitting.",
      de: "Was Sie vor der Einrichtung von Clinicsy bereithalten, damit sie in einem Durchgang gelingt.",
      ar: "ما تجهّزه قبل إعداد Clinicsy، لينتهي الإعداد في جلسة واحدة.",
    },
    groups: {
      en: [
        { h: "Your clinic", items: ["The clinic's name as patients should see it", "Each location's address", "Opening hours for each location, including breaks"] },
        { h: "Services", items: ["The name of every service you offer online", "How long each one takes"] },
        { h: "Doctors", items: ["Each doctor's name as patients should see it", "Which services each doctor offers", "Where and when each doctor works"] },
        { h: "Team", items: ["Email addresses of the people you'll invite", "Which role each person gets: admin, reception or doctor"] },
        { h: "Website", items: ["Which template is closest: dental, dermatology or eye clinic", "A short text about your clinic", "Which languages your website should show"] },
      ],
      de: [
        { h: "Ihre Praxis", items: ["Der Praxisname, wie Patienten ihn sehen sollen", "Die Adresse jedes Standorts", "Öffnungszeiten jedes Standorts, mit Pausen"] },
        { h: "Leistungen", items: ["Der Name jeder Leistung, die online buchbar sein soll", "Wie lange jede dauert"] },
        { h: "Ärzte", items: ["Der Name jedes Arztes, wie Patienten ihn sehen sollen", "Welche Leistungen jeder Arzt anbietet", "Wo und wann jeder Arzt arbeitet"] },
        { h: "Team", items: ["E-Mail-Adressen der Personen, die Sie einladen", "Welche Rolle jede Person bekommt: Administrator, Empfang oder Arzt"] },
        { h: "Website", items: ["Welche Vorlage am besten passt: Zahnarzt-, Haut- oder Augenarztpraxis", "Ein kurzer Text über Ihre Praxis", "In welchen Sprachen Ihre Website erscheinen soll"] },
      ],
      ar: [
        { h: "عيادتك", items: ["اسم العيادة كما يجب أن يراه المرضى", "عنوان كل فرع", "ساعات العمل لكل فرع، مع الاستراحات"] },
        { h: "الخدمات", items: ["اسم كل خدمة تريد حجزها عبر الموقع", "مدة كل منها"] },
        { h: "الأطباء", items: ["اسم كل طبيب كما يجب أن يراه المرضى", "الخدمات التي يقدّمها كل طبيب", "أين ومتى يعمل كل طبيب"] },
        { h: "الفريق", items: ["عناوين بريد الأشخاص الذين ستدعوهم", "دور كل شخص: مدير أو استقبال أو طبيب"] },
        { h: "الموقع", items: ["القالب الأقرب: أسنان أو جلدية أو عيون", "نص قصير عن عيادتك", "اللغات التي يجب أن يظهر بها موقعك"] },
      ],
    },
  },
  {
    id: "domain",
    title: { en: "Connecting your domain", de: "Die eigene Domain verbinden", ar: "ربط نطاقك الخاص" },
    intro: {
      en: "The steps to put your clinic's website on a domain you own. Professional and Multi-location plans.",
      de: "Die Schritte, um die Website Ihrer Praxis unter Ihrer eigenen Domain zu betreiben. Tarife Professional und Multi-location.",
      ar: "خطوات تشغيل موقع عيادتك على نطاق تملكه. في باقتي الاحترافية ومتعددة الفروع.",
    },
    groups: {
      en: [
        { h: "Before you start", items: ["Login details for your domain provider", "The exact domain, for example www.your-clinic.de"] },
        { h: "In Clinicsy", items: ["Open Domains in the dashboard and add the domain", "Note the code and the Clinicsy address shown there"] },
        { h: "At your domain provider", items: ["Create a TXT record named _clinicsy-verify with the code", "Create a CNAME record pointing to your Clinicsy address"] },
        { h: "Back in Clinicsy", items: ["Click Verify", "Not found yet? Wait for the DNS change to spread and try again later"] },
      ],
      de: [
        { h: "Bevor Sie beginnen", items: ["Zugangsdaten für Ihren Domain-Anbieter", "Die genaue Domain, zum Beispiel www.ihre-praxis.de"] },
        { h: "In Clinicsy", items: ["Im Dashboard „Domains“ öffnen und die Domain hinzufügen", "Den Code und die dort angezeigte Clinicsy-Adresse notieren"] },
        { h: "Bei Ihrem Domain-Anbieter", items: ["Einen TXT-Eintrag namens _clinicsy-verify mit dem Code anlegen", "Einen CNAME-Eintrag auf Ihre Clinicsy-Adresse anlegen"] },
        { h: "Zurück in Clinicsy", items: ["Auf „Prüfen“ klicken", "Noch nicht gefunden? Warten, bis sich die DNS-Änderung verbreitet hat, und später erneut versuchen"] },
      ],
      ar: [
        { h: "قبل أن تبدأ", items: ["بيانات الدخول إلى مزوّد نطاقك", "النطاق بالضبط، مثلاً www.your-clinic.de"] },
        { h: "في Clinicsy", items: ["افتح صفحة النطاقات في لوحة التحكم وأضف النطاق", "دوّن الرمز وعنوان Clinicsy الظاهرين هناك"] },
        { h: "عند مزوّد النطاق", items: ["أنشئ سجل TXT باسم _clinicsy-verify يحمل الرمز", "أنشئ سجل CNAME يشير إلى عنوانك في Clinicsy"] },
        { h: "عُد إلى Clinicsy", items: ["اضغط تحقّق", "لم يُعثر عليه بعد؟ انتظر انتشار تغيير DNS ثم حاول لاحقاً"] },
      ],
    },
  },
  {
    id: "launch",
    title: { en: "Before you publish your website", de: "Bevor Sie Ihre Website veröffentlichen", ar: "قبل نشر موقعك" },
    intro: {
      en: "A last check before patients see your website. You can still change everything after publishing.",
      de: "Eine letzte Prüfung, bevor Patienten Ihre Website sehen. Nach dem Veröffentlichen können Sie weiterhin alles ändern.",
      ar: "مراجعة أخيرة قبل أن يرى المرضى موقعك. ويمكنك تعديل كل شيء بعد النشر أيضاً.",
    },
    groups: {
      en: [
        { h: "Content", items: ["Texts written in every language you turned on", "Sections you don't need are turned off", "Colours fit your clinic"] },
        { h: "Booking", items: ["Every bookable service has the right length", "Each doctor is linked to their services", "Opening hours and days off are correct"] },
        { h: "Try it", items: ["Open the preview and book a test appointment", "Check the confirmation email arrives", "Cancel the test appointment afterwards"] },
        { h: "Then", items: ["Publish", "Link your existing website or social profiles to your booking page"] },
      ],
      de: [
        { h: "Inhalt", items: ["Texte in jeder eingeschalteten Sprache geschrieben", "Nicht benötigte Abschnitte ausgeschaltet", "Farben passen zu Ihrer Praxis"] },
        { h: "Buchung", items: ["Jede buchbare Leistung hat die richtige Dauer", "Jeder Arzt ist mit seinen Leistungen verknüpft", "Öffnungszeiten und freie Tage stimmen"] },
        { h: "Ausprobieren", items: ["Die Vorschau öffnen und einen Testtermin buchen", "Prüfen, ob die Bestätigungs-E-Mail ankommt", "Den Testtermin danach absagen"] },
        { h: "Dann", items: ["Veröffentlichen", "Ihre bisherige Website oder Social-Media-Profile mit der Buchungsseite verlinken"] },
      ],
      ar: [
        { h: "المحتوى", items: ["النصوص مكتوبة بكل لغة فعّلتها", "الأقسام غير اللازمة مخفية", "الألوان تناسب عيادتك"] },
        { h: "الحجز", items: ["كل خدمة قابلة للحجز مدتها صحيحة", "كل طبيب مرتبط بخدماته", "ساعات العمل وأيام الإجازة صحيحة"] },
        { h: "جرّب", items: ["افتح المعاينة واحجز موعداً تجريبياً", "تأكد من وصول رسالة التأكيد", "ألغِ الموعد التجريبي بعدها"] },
        { h: "بعد ذلك", items: ["انشر الموقع", "اربط موقعك الحالي أو حساباتك على وسائل التواصل بصفحة الحجز"] },
      ],
    },
  },
];

export const findChecklist = (id: string) => checklists.find((c) => c.id === id);
