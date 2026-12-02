import type { NotificationKind } from "@/lib/db/schema";

type L = "ar" | "de" | "en";
export interface EmailVars {
  clinicName?: string;
  when?: string;
  serviceName?: string;
  doctorName?: string;
  branchName?: string;
  address?: string | null;
  manageUrl?: string;
  url?: string;
}
export interface RenderedEmail { subject: string; text: string; html: string }

const T: Record<NotificationKind, Record<L, { subject: string; lines: string[]; cta?: string }>> = {
  appointment_confirmation: {
    en: { subject: "Your appointment at {clinicName} is confirmed", lines: ["Your appointment is confirmed.", "{serviceName} with {doctorName}", "{when}", "{branchName} {address}"], cta: "Manage appointment" },
    de: { subject: "Ihr Termin bei {clinicName} ist bestätigt", lines: ["Ihr Termin ist bestätigt.", "{serviceName} bei {doctorName}", "{when}", "{branchName} {address}"], cta: "Termin verwalten" },
    ar: { subject: "تم تأكيد موعدك في {clinicName}", lines: ["تم تأكيد موعدك.", "{serviceName} مع {doctorName}", "{when}", "{branchName} {address}"], cta: "إدارة الموعد" },
  },
  appointment_rescheduled: {
    en: { subject: "Your appointment at {clinicName} was moved", lines: ["Your appointment has a new time.", "{serviceName} with {doctorName}", "{when}"], cta: "Manage appointment" },
    de: { subject: "Ihr Termin bei {clinicName} wurde verschoben", lines: ["Ihr Termin hat eine neue Uhrzeit.", "{serviceName} bei {doctorName}", "{when}"], cta: "Termin verwalten" },
    ar: { subject: "تم تغيير موعدك في {clinicName}", lines: ["تم تحديد وقت جديد لموعدك.", "{serviceName} مع {doctorName}", "{when}"], cta: "إدارة الموعد" },
  },
  appointment_cancelled: {
    en: { subject: "Your appointment at {clinicName} was cancelled", lines: ["Your appointment on {when} has been cancelled."] },
    de: { subject: "Ihr Termin bei {clinicName} wurde storniert", lines: ["Ihr Termin am {when} wurde storniert."] },
    ar: { subject: "تم إلغاء موعدك في {clinicName}", lines: ["تم إلغاء موعدك بتاريخ {when}."] },
  },
  appointment_reminder: {
    en: { subject: "Reminder: your appointment tomorrow at {clinicName}", lines: ["This is a reminder of your appointment.", "{serviceName} with {doctorName}", "{when}", "{branchName} {address}"], cta: "Manage appointment" },
    de: { subject: "Erinnerung: Ihr Termin morgen bei {clinicName}", lines: ["Wir erinnern Sie an Ihren Termin.", "{serviceName} bei {doctorName}", "{when}", "{branchName} {address}"], cta: "Termin verwalten" },
    ar: { subject: "تذكير: موعدك غداً في {clinicName}", lines: ["نذكّرك بموعدك.", "{serviceName} مع {doctorName}", "{when}", "{branchName} {address}"], cta: "إدارة الموعد" },
  },
  staff_invitation: {
    en: { subject: "You have been invited to {clinicName} on Clinicsy", lines: ["You have been invited to join {clinicName}.", "The invitation is valid for 7 days."], cta: "Accept invitation" },
    de: { subject: "Einladung zu {clinicName} auf Clinicsy", lines: ["Sie wurden eingeladen, {clinicName} beizutreten.", "Die Einladung ist 7 Tage gültig."], cta: "Einladung annehmen" },
    ar: { subject: "دعوة للانضمام إلى {clinicName} على Clinicsy", lines: ["تمت دعوتك للانضمام إلى {clinicName}.", "الدعوة صالحة لمدة 7 أيام."], cta: "قبول الدعوة" },
  },
  email_verification: {
    en: { subject: "Confirm your e-mail address", lines: ["Please confirm your e-mail address for Clinicsy."], cta: "Confirm e-mail" },
    de: { subject: "Bestätigen Sie Ihre E-Mail-Adresse", lines: ["Bitte bestätigen Sie Ihre E-Mail-Adresse für Clinicsy."], cta: "E-Mail bestätigen" },
    ar: { subject: "أكّد بريدك الإلكتروني", lines: ["يرجى تأكيد بريدك الإلكتروني في Clinicsy."], cta: "تأكيد البريد" },
  },
  newsletter_confirmation: {
    en: { subject: "Confirm your subscription to the Clinicsy blog", lines: ["Please confirm that you want to receive new Clinicsy articles by email.", "If you didn't ask for this, ignore this email and nothing will be sent. The link expires in 7 days."], cta: "Confirm subscription" },
    de: { subject: "Bestätigen Sie Ihr Abonnement des Clinicsy-Blogs", lines: ["Bitte bestätigen Sie, dass Sie neue Clinicsy-Artikel per E-Mail erhalten möchten.", "Falls Sie das nicht angefordert haben, ignorieren Sie diese E-Mail; dann wird nichts gesendet. Der Link ist 7 Tage gültig."], cta: "Abonnement bestätigen" },
    ar: { subject: "أكّد اشتراكك في مدونة Clinicsy", lines: ["يرجى تأكيد رغبتك في تلقي مقالات Clinicsy الجديدة بالبريد.", "إذا لم تطلب ذلك، تجاهل هذه الرسالة ولن يُرسل إليك شيء. تنتهي صلاحية الرابط خلال 7 أيام."], cta: "تأكيد الاشتراك" },
  },
  password_reset: {
    en: { subject: "Reset your password", lines: ["Someone requested a password reset for your account.", "If this was not you, ignore this e-mail. The link expires in 1 hour."], cta: "Reset password" },
    de: { subject: "Passwort zurücksetzen", lines: ["Es wurde ein Zurücksetzen Ihres Passworts angefordert.", "Falls Sie das nicht waren, ignorieren Sie diese E-Mail. Der Link ist 1 Stunde gültig."], cta: "Passwort zurücksetzen" },
    ar: { subject: "إعادة تعيين كلمة المرور", lines: ["تم طلب إعادة تعيين كلمة المرور لحسابك.", "إذا لم تكن أنت، تجاهل هذه الرسالة. تنتهي صلاحية الرابط خلال ساعة."], cta: "إعادة التعيين" },
  },
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const fill = (tpl: string, v: EmailVars) => tpl.replace(/\{(\w+)\}/g, (_, k: string) => String((v as Record<string, unknown>)[k] ?? "")).trim();

export function renderEmail(kind: NotificationKind, locale: L, vars: EmailVars): RenderedEmail {
  const t = T[kind][locale] ?? T[kind].en;
  const lines = t.lines.map((l) => fill(l, vars)).filter(Boolean);
  const link = vars.manageUrl ?? vars.url;
  const dir = locale === "ar" ? "rtl" : "ltr";
  const text = [...lines, link && t.cta ? `${t.cta}: ${link}` : ""].filter(Boolean).join("\n");
  const html = `<!doctype html><html lang="${locale}" dir="${dir}"><body style="font-family:system-ui,sans-serif;line-height:1.5">${lines
    .map((l) => `<p>${esc(l)}</p>`)
    .join("")}${link && t.cta ? `<p><a href="${esc(link)}">${esc(t.cta)}</a></p>` : ""}</body></html>`;
  return { subject: fill(t.subject, vars), text, html };
}
