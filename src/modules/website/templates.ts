import type { Section, Theme, WebsiteDraft, WebsiteSnapshot } from "./sections";

export interface WebsiteTemplate {
  key: "dental" | "dermatology" | "ophthalmology";
  name: { ar: string; de: string; en: string };
  theme: Theme;
  sections: Section[];
}

type L3 = { ar: string; de: string; en: string };

const common = (opts: { heroTitle: L3; heroSub: L3; about: L3; faq: { q: L3; a: L3 }[] }): Section[] => [
  {
    id: "hero", type: "hero", visible: true,
    title: opts.heroTitle, subtitle: opts.heroSub,
    ctaLabel: { ar: "احجز موعداً", de: "Termin buchen", en: "Book an appointment" },
  },
  {
    id: "about", type: "about", visible: true,
    title: { ar: "من نحن", de: "Über uns", en: "About us" }, body: opts.about,
  },
  {
    id: "services", type: "services", visible: true,
    title: { ar: "خدماتنا", de: "Unsere Leistungen", en: "Our services" },
    intro: { ar: "اختر الخدمة المناسبة واحجز مباشرة عبر الإنترنت.", de: "Wählen Sie eine Leistung und buchen Sie direkt online.", en: "Choose a service and book online in seconds." },
  },
  {
    id: "doctors", type: "doctors", visible: true,
    title: { ar: "فريقنا الطبي", de: "Unser Team", en: "Our team" },
    intro: { ar: "أطباء ذوو خبرة يهتمون بك.", de: "Erfahrene Ärztinnen und Ärzte, die sich Zeit für Sie nehmen.", en: "Experienced doctors who take time for you." },
  },
  {
    id: "hours", type: "hours", visible: true,
    title: { ar: "ساعات العمل", de: "Öffnungszeiten", en: "Opening hours" },
  },
  {
    id: "faq", type: "faq", visible: true,
    title: { ar: "الأسئلة الشائعة", de: "Häufige Fragen", en: "Frequently asked questions" },
    items: [
      ...opts.faq,
      {
        q: { ar: "كيف أُلغي موعدي؟", de: "Wie storniere ich meinen Termin?", en: "How do I cancel my appointment?" },
        a: { ar: "استخدم الرابط الموجود في رسالة التأكيد لإلغاء الموعد أو تغييره.", de: "Nutzen Sie den Link in Ihrer Bestätigungs-E-Mail, um den Termin zu ändern oder abzusagen.", en: "Use the link in your confirmation e-mail to reschedule or cancel." },
      },
    ],
  },
  {
    id: "booking", type: "booking", visible: true,
    title: { ar: "احجز موعدك الآن", de: "Jetzt Termin vereinbaren", en: "Book your visit" },
    body: { ar: "الحجز عبر الإنترنت متاح على مدار الساعة.", de: "Online-Buchung rund um die Uhr.", en: "Online booking is available 24/7." },
    ctaLabel: { ar: "احجز", de: "Buchen", en: "Book now" },
  },
  {
    id: "contact", type: "contact", visible: true,
    title: { ar: "تواصل معنا", de: "Kontakt", en: "Contact" },
    body: { ar: "يسعدنا تواصلك معنا.", de: "Wir freuen uns auf Ihre Nachricht.", en: "We look forward to hearing from you." },
  },
];

export const TEMPLATES: WebsiteTemplate[] = [
  {
    key: "dental",
    name: { ar: "عيادة أسنان", de: "Zahnarztpraxis", en: "Dental clinic" },
    theme: { preset: "teal", font: "sans" },
    sections: common({
      heroTitle: { ar: "ابتسامة صحية تبدأ هنا", de: "Gesunde Zähne, strahlendes Lächeln", en: "Healthy teeth, confident smiles" },
      heroSub: { ar: "رعاية أسنان شاملة للعائلة كلها بأحدث التقنيات.", de: "Moderne Zahnmedizin für die ganze Familie.", en: "Modern dentistry for the whole family." },
      about: { ar: "نقدم فحوصات دورية وتنظيفاً وتجميلاً للأسنان في بيئة مريحة.", de: "Wir bieten Vorsorge, professionelle Zahnreinigung und ästhetische Behandlungen in entspannter Atmosphäre.", en: "We offer check-ups, professional cleaning and cosmetic treatments in a relaxed setting." },
      faq: [{
        q: { ar: "كم مرة يجب أن أزور طبيب الأسنان؟", de: "Wie oft sollte ich zur Kontrolle?", en: "How often should I have a check-up?" },
        a: { ar: "ننصح بزيارة كل ستة أشهر.", de: "Wir empfehlen eine Kontrolle alle sechs Monate.", en: "We recommend a check-up every six months." },
      }],
    }),
  },
  {
    key: "dermatology",
    name: { ar: "عيادة جلدية", de: "Hautarztpraxis", en: "Dermatology clinic" },
    theme: { preset: "rose", font: "serif" },
    sections: common({
      heroTitle: { ar: "بشرة صحية بثقة", de: "Gesunde Haut mit Vertrauen", en: "Healthy skin, with confidence" },
      heroSub: { ar: "طب الجلدية الطبي والتجميلي تحت سقف واحد.", de: "Medizinische und ästhetische Dermatologie unter einem Dach.", en: "Medical and aesthetic dermatology under one roof." },
      about: { ar: "فريقنا متخصص في فحص الشامات وعلاج حب الشباب والعناية بالبشرة.", de: "Unser Team ist spezialisiert auf Hautkrebsvorsorge, Aknebehandlung und Hautpflege.", en: "Our team specialises in skin cancer screening, acne treatment and skin care." },
      faq: [{
        q: { ar: "هل أحتاج إلى تحويل؟", de: "Brauche ich eine Überweisung?", en: "Do I need a referral?" },
        a: { ar: "لا، يمكنك الحجز مباشرة.", de: "Nein, Sie können direkt einen Termin buchen.", en: "No, you can book directly." },
      }],
    }),
  },
  {
    key: "ophthalmology",
    name: { ar: "عيادة عيون / عامة", de: "Augenarzt / Allgemein", en: "Eye care / General" },
    theme: { preset: "blue", font: "sans" },
    sections: common({
      heroTitle: { ar: "رؤية أوضح لحياة أفضل", de: "Klare Sicht für Ihr Leben", en: "Clear vision for a better life" },
      heroSub: { ar: "فحوصات النظر وعلاج أمراض العيون للكبار والأطفال.", de: "Sehtests und Augenheilkunde für Erwachsene und Kinder.", en: "Eye exams and eye care for adults and children." },
      about: { ar: "نوفر فحوصات شاملة للعين وقياس النظر ومتابعة الأمراض المزمنة.", de: "Wir bieten umfassende Augenuntersuchungen, Sehschärfenbestimmung und Verlaufskontrollen.", en: "We provide comprehensive eye exams, vision testing and follow-up care." },
      faq: [{
        q: { ar: "هل يمكنني القيادة بعد توسيع الحدقة؟", de: "Darf ich nach dem Pupillenerweitern Auto fahren?", en: "Can I drive after pupil dilation?" },
        a: { ar: "لا ننصح بذلك لعدة ساعات.", de: "Bitte verzichten Sie einige Stunden darauf.", en: "Please avoid driving for a few hours." },
      }],
    }),
  },
];

export function getTemplate(key: string): WebsiteTemplate {
  return TEMPLATES.find((t) => t.key === key) ?? TEMPLATES[2]!;
}

/** Exact lookup (no fallback): used where an unknown key must 404. */
export function findTemplate(key: string): WebsiteTemplate | undefined {
  return TEMPLATES.find((t) => t.key === key);
}

const PREVIEW_META = { versionNumber: 0, publishedAt: new Date(0).toISOString() } as const;

/** Snapshot of a template as it would look on this clinic's site; touches neither the draft nor the template. */
export function templateSnapshot(tpl: WebsiteTemplate, draft: WebsiteDraft): WebsiteSnapshot {
  const { theme, sections } = structuredClone({ theme: tpl.theme, sections: tpl.sections });
  return { theme, sections, enabledLocales: [...draft.enabledLocales], defaultLocale: draft.defaultLocale, templateKey: tpl.key, ...PREVIEW_META };
}

/** Snapshot of the in-memory draft, for the editor's live preview. */
export function draftSnapshot(draft: WebsiteDraft, templateKey: string): WebsiteSnapshot {
  return { ...draft, templateKey, ...PREVIEW_META };
}
