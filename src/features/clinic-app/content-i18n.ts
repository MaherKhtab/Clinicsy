import type { Workspace } from "./contract";

/**
 * محتوى العيادة بثلاث لغات: [عربي، إنكليزي، ألماني]. عند الربط تأتي الترجمات من السيرفر مع كل خدمة وطبيب وفرع.
 * اسم المريض لا يُترجم، ويبقى كما سُجّل.
 */
const rows = [
  // عيادات
  ["مركز إلبه للجلدية", "Elbe Skin Center", "Hautzentrum Elbe"],
  ["عيادة الشفاء", "Al-Shifa Clinic", "Praxis Al-Shifa"],
  ["عيادة الياسمين", "Al-Yasmin Clinic", "Praxis Al-Yasmin"],
  ["عيادة زونينفيغ للأطفال", "Sonnenweg Pediatrics", "Kinderarztpraxis Sonnenweg"],
  // مدن وفروع
  ["هامبورغ", "Hamburg", "Hamburg"], ["برلين", "Berlin", "Berlin"], ["كولن", "Cologne", "Köln"], ["بون", "Bonn", "Bonn"],
  ["هامبورغ ألتونا", "Hamburg Altona", "Hamburg Altona"], ["هامبورغ إيبندورف", "Hamburg Eppendorf", "Hamburg Eppendorf"],
  ["برلين نويكولن", "Berlin Neukölln", "Berlin Neukölln"], ["وسط بون", "Bonn Center", "Bonn Zentrum"],
  // أطباء
  ["د. مارا فوغت", "Dr. Mara Vogt", "Dr. Mara Vogt"], ["د. عمر خليل", "Dr. Omar Khalil", "Dr. Omar Khalil"], ["د. يوناس فيبر", "Dr. Jonas Weber", "Dr. Jonas Weber"],
  ["د. رنا عزيز", "Dr. Rana Aziz", "Dr. Rana Aziz"], ["د. فيليكس براندت", "Dr. Felix Brandt", "Dr. Felix Brandt"],
  ["د. ربى منصور", "Dr. Ruba Mansour", "Dr. Ruba Mansour"], ["د. سامر الحلبي", "Dr. Samer Al-Halabi", "Dr. Samer Al-Halabi"], ["د. هالة نصر", "Dr. Hala Nasr", "Dr. Hala Nasr"],
  ["د. ياسمين عودة", "Dr. Yasmin Odeh", "Dr. Yasmin Odeh"], ["د. بشار عيسى", "Dr. Bashar Issa", "Dr. Bashar Issa"],
  ["د. لينا حداد", "Dr. Lina Haddad", "Dr. Lina Haddad"], ["د. باول ريشتر", "Dr. Paul Richter", "Dr. Paul Richter"],
  // خدمات
  ["فحص سرطان الجلد", "Skin cancer screening", "Hautkrebsvorsorge"], ["استشارة حب الشباب", "Acne consultation", "Akne-Sprechstunde"], ["اختبار حساسية", "Allergy test", "Allergietest"],
  ["علاج بالليزر", "Laser treatment", "Laserbehandlung"], ["فحص الشامات", "Mole check", "Muttermalkontrolle"], ["علاج الندبات", "Scar therapy", "Narbentherapie"],
  ["كشف عام", "General checkup", "Allgemeine Untersuchung"], ["متابعة ضغط وسكري", "Blood pressure & diabetes", "Blutdruck & Diabetes"], ["تخطيط قلب", "ECG", "EKG"], ["تطعيم", "Vaccination", "Impfung"],
  ["استشارة أولى", "First consultation", "Erstberatung"], ["متابعة", "Follow-up", "Nachsorge"], ["فحص دم", "Blood test", "Blutuntersuchung"], ["تغذية علاجية", "Nutrition therapy", "Ernährungstherapie"],
  ["ليزر 1", "Laser 1", "Laser 1"], ["جهاز تخطيط القلب", "ECG device", "EKG-Gerät"],
  ["فحص نمو الطفل", "Child development check", "U-Untersuchung"], ["استشارة طارئة", "Urgent consultation", "Akutsprechstunde"], ["وظائف الرئة", "Lung function test", "Lungenfunktion"],
];
const index = { ar: 0, en: 1, de: 2 } as Record<string, number>;
const known = new Map(rows.flatMap((r) => r.map((name) => [name, r] as const)));
/** الاسم بلغة الصفحة، أو الاسم الأصلي إن لم تُضف ترجمته بعد. */
export const localName = (name: string, locale: string) => known.get(name)?.[index[locale] ?? 0] ?? name;

export function localize(w: Workspace, locale: string): Workspace {
  const named = <T extends { name: string }>(list: T[]) => list.map((x) => ({ ...x, name: localName(x.name, locale) }));
  return { ...w, branches: named(w.branches), doctors: named(w.doctors), services: named(w.services), resources: named(w.resources) };
}
