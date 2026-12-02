/**
 * Articles for /resources (guides) and /resources/blog (posts). Each one describes how Clinicsy
 * really works today; when the product changes, the article changes with it.
 *
 * To add one: give it a unique slug, the publication date, its kind, and the text in all three
 * languages. The newest appear first (same date: list order). Never attribute a text to a person who didn't write it.
 */
export type Lang = "ar" | "de" | "en";
export type Block = { h: string } | { p: string } | { list: string[] } | { steps: string[] };
type L<T> = Record<Lang, T>;

export type Article = {
  slug: string;
  /** guide = "Tips and guides" on /resources; post = the blog. */
  kind: "guide" | "post";
  /** Publication date (ISO). */
  date: string;
  /** A short topic label shown on the card. */
  topic: L<string>;
  title: L<string>;
  summary: L<string>;
  body: L<Block[]>;
  /** Optional link at the end of the article. */
  next?: { href: string; label: L<string> };
};

export const articles: Article[] = [
  {
    slug: "first-setup",
    kind: "guide",
    date: "2026-12-02",
    topic: { en: "Getting started", de: "Erste Schritte", ar: "البداية" },
    title: { en: "Set up your clinic in five steps", de: "Ihre Praxis in fünf Schritten einrichten", ar: "جهّز عيادتك في خمس خطوات" },
    summary: {
      en: "From signing up to a website that takes bookings: what the setup asks for and what to do after it.",
      de: "Von der Registrierung bis zur Website, die Buchungen annimmt: was die Einrichtung abfragt und was danach kommt.",
      ar: "من التسجيل إلى موقع يستقبل الحجوزات: ما يطلبه الإعداد وما تفعله بعده.",
    },
    body: {
      en: [
        { p: "You need an email address, nothing else. After you confirm it, your free trial on the Professional plan starts and Clinicsy walks you through a short setup." },
        { h: "The five steps" },
        { steps: ["Clinic name: the name patients will see on your website and in their emails.", "First location: address and opening hours.", "First service: its name and how long it takes. The length decides which times can be booked.", "First doctor: who offers the service.", "Website template: dental, dermatology or eye clinic. Every other clinic picks the closest one and changes texts and colours."] },
        { h: "After the setup" },
        { list: ["Add the rest of your services, doctors and locations from the dashboard.", "Edit your website's texts and colours and turn sections on or off.", "Publish when you're ready. Nothing goes live before that, and every published version can be restored."] },
        { p: "Your website gets its own address straight away. Invite your team when the clinic is set up, so they start with everything in place." },
      ],
      de: [
        { p: "Sie brauchen nur eine E-Mail-Adresse. Nach der Bestätigung beginnt Ihre kostenlose Testphase im Tarif Professional, und Clinicsy führt Sie durch eine kurze Einrichtung." },
        { h: "Die fünf Schritte" },
        { steps: ["Praxisname: der Name, den Patienten auf Ihrer Website und in ihren E-Mails sehen.", "Erster Standort: Adresse und Öffnungszeiten.", "Erste Leistung: Name und Dauer. Die Dauer bestimmt, welche Zeiten buchbar sind.", "Erster Arzt: wer die Leistung anbietet.", "Website-Vorlage: Zahnarzt-, Haut- oder Augenarztpraxis. Jede andere Praxis wählt die passendste und ändert Texte und Farben."] },
        { h: "Nach der Einrichtung" },
        { list: ["Weitere Leistungen, Ärzte und Standorte im Dashboard ergänzen.", "Texte und Farben der Website bearbeiten und Abschnitte ein- oder ausschalten.", "Veröffentlichen, wenn Sie bereit sind. Vorher geht nichts online, und jede veröffentlichte Version lässt sich wiederherstellen."] },
        { p: "Ihre Website bekommt sofort eine eigene Adresse. Laden Sie Ihr Team ein, wenn die Praxis eingerichtet ist, dann findet es alles an seinem Platz." },
      ],
      ar: [
        { p: "تحتاج إلى بريد إلكتروني فقط. بعد تأكيده تبدأ تجربتك المجانية على الباقة الاحترافية، ويرافقك Clinicsy في إعداد قصير." },
        { h: "الخطوات الخمس" },
        { steps: ["اسم العيادة: الاسم الذي يراه المرضى على موقعك وفي رسائلهم.", "الفرع الأول: العنوان وساعات العمل.", "الخدمة الأولى: اسمها ومدتها. والمدة تحدد الأوقات التي يمكن حجزها.", "الطبيب الأول: من يقدّم الخدمة.", "قالب الموقع: عيادة أسنان أو جلدية أو عيون. وأي عيادة أخرى تختار الأقرب وتغيّر النصوص والألوان."] },
        { h: "بعد الإعداد" },
        { list: ["أضف بقية الخدمات والأطباء والفروع من لوحة التحكم.", "عدّل نصوص الموقع وألوانه، وأظهر الأقسام أو أخفها.", "انشر عندما تكون جاهزاً. لا شيء يظهر قبل ذلك، ويمكن استعادة أي نسخة منشورة."] },
        { p: "يحصل موقعك على عنوانه الخاص فوراً. وادعُ فريقك بعد إعداد العيادة، ليجد كل شيء في مكانه." },
      ],
    },
    next: { href: "/resources/checklists/before-setup", label: { en: "Print the preparation checklist", de: "Checkliste zur Vorbereitung drucken", ar: "اطبع قائمة التحضير" } },
  },
  {
    slug: "one-calendar",
    kind: "post",
    date: "2026-12-02",
    topic: { en: "Booking", de: "Buchung", ar: "الحجز" },
    title: { en: "Why a time can't be booked twice", de: "Warum eine Zeit nicht doppelt vergeben werden kann", ar: "لماذا لا يمكن حجز الوقت نفسه مرتين" },
    summary: {
      en: "Online, phone and desk bookings meet in one calendar. Here's what happens when two people want the same time.",
      de: "Online-, Telefon- und Empfangsbuchungen treffen sich in einem Kalender. Das passiert, wenn zwei Menschen dieselbe Zeit wollen.",
      ar: "حجوزات الموقع والهاتف والاستقبال تلتقي في تقويم واحد. وهذا ما يحدث عندما يريد شخصان الوقت نفسه.",
    },
    body: {
      en: [
        { p: "Double bookings usually happen between two lists: the website shows a time as free while reception has just given it away on the phone. Clinicsy keeps one calendar for every channel, so there is only one answer to \"is 10:30 free?\"." },
        { h: "When two people try at once" },
        { p: "If two people book the same time with the same doctor at the same moment, only the first booking is accepted. The second person is asked to pick another time, before anything is confirmed." },
        { h: "When two colleagues edit the same appointment" },
        { p: "If a colleague changed an appointment a moment ago and you save your version of it, Clinicsy shows you their change instead of quietly overwriting it." },
        { p: "Free times are worked out from opening hours, each service's length and each doctor's existing appointments, so what a patient sees is what the clinic can really offer." },
      ],
      de: [
        { p: "Doppelbuchungen entstehen meist zwischen zwei Listen: Die Website zeigt eine Zeit als frei, während der Empfang sie gerade am Telefon vergeben hat. Clinicsy führt einen Kalender für jeden Kanal, also gibt es auf „Ist 10:30 frei?“ nur eine Antwort." },
        { h: "Wenn zwei gleichzeitig buchen" },
        { p: "Buchen zwei Menschen im selben Moment dieselbe Zeit beim selben Arzt, wird nur die erste Buchung angenommen. Die zweite Person wird gebeten, eine andere Zeit zu wählen, bevor etwas bestätigt ist." },
        { h: "Wenn zwei Kolleginnen denselben Termin ändern" },
        { p: "Hat eine Kollegin einen Termin gerade geändert und Sie speichern Ihre Fassung, zeigt Clinicsy Ihnen ihre Änderung, statt sie still zu überschreiben." },
        { p: "Freie Zeiten ergeben sich aus Öffnungszeiten, der Dauer jeder Leistung und den bestehenden Terminen jedes Arztes. Was ein Patient sieht, kann die Praxis also wirklich anbieten." },
      ],
      ar: [
        { p: "يحدث الحجز المزدوج عادة بين قائمتين: الموقع يُظهر وقتاً متاحاً بينما أعطاه الاستقبال للتو على الهاتف. يحتفظ Clinicsy بتقويم واحد لكل القنوات، فيكون لسؤال \"هل الساعة 10:30 متاحة؟\" جواب واحد فقط." },
        { h: "عندما يحجز شخصان في اللحظة نفسها" },
        { p: "إذا حجز شخصان الوقت نفسه مع الطبيب نفسه في اللحظة نفسها، يُقبل الحجز الأول فقط. ويُطلب من الثاني اختيار وقت آخر قبل تأكيد أي شيء." },
        { h: "عندما يعدّل زميلان الموعد نفسه" },
        { p: "إذا عدّلت زميلتك موعداً قبل لحظة ثم حفظت أنت نسختك منه، يعرض لك Clinicsy تعديلها بدلاً من أن يكتب فوقه بصمت." },
        { p: "تُحسب الأوقات المتاحة من ساعات العمل ومدة كل خدمة ومواعيد كل طبيب، فما يراه المريض هو ما تستطيع العيادة تقديمه فعلاً." },
      ],
    },
    next: { href: "/solutions#reception", label: { en: "Clinicsy for reception", de: "Clinicsy für den Empfang", ar: "Clinicsy للاستقبال" } },
  },
  {
    slug: "own-domain",
    kind: "guide",
    date: "2026-12-02",
    topic: { en: "Website", de: "Website", ar: "الموقع" },
    title: { en: "Connect your own domain", de: "Die eigene Domain verbinden", ar: "اربط نطاقك الخاص" },
    summary: {
      en: "Two DNS records at your domain provider, one click in Clinicsy, and your website runs on your address.",
      de: "Zwei DNS-Einträge bei Ihrem Domain-Anbieter, ein Klick in Clinicsy, und Ihre Website läuft unter Ihrer Adresse.",
      ar: "سجلّان في إعدادات DNS عند مزوّد نطاقك، ونقرة في Clinicsy، فيعمل موقعك على عنوانك.",
    },
    body: {
      en: [
        { p: "Every clinic gets an address like your-clinic.clinicsy.com. On the Professional and Multi-location plans you can also use a domain you own, such as www.your-clinic.de." },
        { steps: ["In the dashboard, open Domains and add your domain.", "Clinicsy shows you a code. At your domain provider, create a TXT record named _clinicsy-verify with that code.", "Create a CNAME record that points your domain to your Clinicsy address, also shown on the Domains page.", "Back in Clinicsy, click Verify. Once the TXT record is found, the domain is used."] },
        { h: "If it isn't found yet" },
        { p: "Changes to DNS can take a while to reach everyone. If Clinicsy can't find the record yet, wait and click Verify again later. Your Clinicsy address keeps working the whole time." },
      ],
      de: [
        { p: "Jede Praxis bekommt eine Adresse wie ihre-praxis.clinicsy.com. In den Tarifen Professional und Multi-location können Sie außerdem eine eigene Domain nutzen, etwa www.ihre-praxis.de." },
        { steps: ["Öffnen Sie im Dashboard „Domains“ und fügen Sie Ihre Domain hinzu.", "Clinicsy zeigt Ihnen einen Code. Legen Sie bei Ihrem Domain-Anbieter einen TXT-Eintrag namens _clinicsy-verify mit diesem Code an.", "Legen Sie einen CNAME-Eintrag an, der Ihre Domain auf Ihre Clinicsy-Adresse zeigt; auch sie steht auf der Seite „Domains“.", "Klicken Sie in Clinicsy auf „Prüfen“. Sobald der TXT-Eintrag gefunden ist, wird die Domain genutzt."] },
        { h: "Wenn er noch nicht gefunden wird" },
        { p: "DNS-Änderungen brauchen manchmal etwas Zeit, bis sie überall ankommen. Findet Clinicsy den Eintrag noch nicht, warten Sie und klicken Sie später erneut auf „Prüfen“. Ihre Clinicsy-Adresse funktioniert die ganze Zeit weiter." },
      ],
      ar: [
        { p: "تحصل كل عيادة على عنوان مثل your-clinic.clinicsy.com. وفي باقتي الاحترافية ومتعددة الفروع يمكنك أيضاً استخدام نطاق تملكه، مثل www.your-clinic.de." },
        { steps: ["افتح صفحة النطاقات في لوحة التحكم وأضف نطاقك.", "يعرض لك Clinicsy رمزاً. أنشئ عند مزوّد نطاقك سجل TXT باسم _clinicsy-verify يحمل هذا الرمز.", "أنشئ سجل CNAME يوجّه نطاقك إلى عنوانك في Clinicsy، وتجده أيضاً في صفحة النطاقات.", "عد إلى Clinicsy واضغط تحقّق. عندما يُعثر على سجل TXT يبدأ استخدام النطاق."] },
        { h: "إذا لم يُعثر على السجل بعد" },
        { p: "قد تحتاج تغييرات DNS بعض الوقت حتى تنتشر. إذا لم يجد Clinicsy السجل بعد، انتظر ثم اضغط تحقّق مرة أخرى لاحقاً. ويبقى عنوانك في Clinicsy يعمل طوال الوقت." },
      ],
    },
    next: { href: "/resources/checklists/domain", label: { en: "Print the domain checklist", de: "Domain-Checkliste drucken", ar: "اطبع قائمة ربط النطاق" } },
  },
  {
    slug: "booking-button",
    kind: "guide",
    date: "2026-12-02",
    topic: { en: "Booking", de: "Buchung", ar: "الحجز" },
    title: { en: "Add booking to the website you already have", de: "Buchung auf Ihre bestehende Website bringen", ar: "أضف الحجز إلى موقعك الحالي" },
    summary: {
      en: "Keep your current website and link a button to your Clinicsy booking page. Every booking lands in your calendar.",
      de: "Behalten Sie Ihre Website und verlinken Sie einen Button mit Ihrer Clinicsy-Buchungsseite. Jede Buchung landet in Ihrem Kalender.",
      ar: "احتفظ بموقعك الحالي واربط زراً بصفحة الحجز في Clinicsy. فيصل كل حجز إلى تقويمك.",
    },
    body: {
      en: [
        { p: "You don't have to replace a website you like. Clinicsy gives every clinic a booking page, and any website builder can link to it." },
        { steps: ["Copy your Clinicsy address from the Domains page in the dashboard.", "Add /book to the end of it: that's your booking page.", "On your current website, add a button such as \"Book an appointment\" that opens this address."] },
        { p: "Patients choose a service, a doctor and a free time there. The booking goes into the same calendar as phone and desk bookings, so a time can never be given out twice." },
      ],
      de: [
        { p: "Eine Website, die Ihnen gefällt, müssen Sie nicht ersetzen. Clinicsy gibt jeder Praxis eine Buchungsseite, und jeder Website-Baukasten kann darauf verlinken." },
        { steps: ["Kopieren Sie Ihre Clinicsy-Adresse von der Seite „Domains“ im Dashboard.", "Hängen Sie /book an: Das ist Ihre Buchungsseite.", "Fügen Sie auf Ihrer bisherigen Website einen Button wie „Termin buchen“ hinzu, der diese Adresse öffnet."] },
        { p: "Dort wählen Patienten Leistung, Arzt und freie Zeit. Die Buchung landet im selben Kalender wie Telefon- und Empfangsbuchungen, so wird keine Zeit doppelt vergeben." },
      ],
      ar: [
        { p: "لا داعي لاستبدال موقع يعجبك. يعطي Clinicsy كل عيادة صفحة حجز، وأي منصة مواقع يمكنها أن تربط بها." },
        { steps: ["انسخ عنوانك في Clinicsy من صفحة النطاقات في لوحة التحكم.", "أضف /book إلى آخره: هذه صفحة الحجز الخاصة بك.", "أضف في موقعك الحالي زراً مثل \"احجز موعداً\" يفتح هذا العنوان."] },
        { p: "هناك يختار المريض الخدمة والطبيب والوقت المتاح. ويدخل الحجز التقويم نفسه مع حجوزات الهاتف والاستقبال، فلا يُعطى الوقت نفسه مرتين." },
      ],
    },
    next: { href: "/services/integration", label: { en: "See what else connects", de: "Was sich noch verbinden lässt", ar: "ما الذي يمكن ربطه أيضاً" } },
  },
  {
    slug: "team-roles",
    kind: "guide",
    date: "2026-12-02",
    topic: { en: "Team", de: "Team", ar: "الفريق" },
    title: { en: "Give each person the right access", de: "Jeder Person den passenden Zugriff geben", ar: "أعطِ كل شخص الصلاحية المناسبة" },
    summary: {
      en: "Owner, admin, reception and doctor: what each role sees, when to create your own, and how to protect accounts.",
      de: "Inhaber, Administrator, Empfang und Arzt: was jede Rolle sieht, wann eigene Rollen sinnvoll sind und wie Sie Konten schützen.",
      ar: "مالك ومدير واستقبال وطبيب: ماذا يرى كل دور، ومتى تنشئ أدواراً خاصة، وكيف تحمي الحسابات.",
    },
    body: {
      en: [
        { list: ["Owner: everything, including the subscription and payment.", "Admin: everything except billing.", "Reception: appointments and patients for the whole clinic.", "Doctor: their own calendar, and can look up patient details."] },
        { h: "Your own roles" },
        { p: "Owners and admins can create roles with exactly the rights a job needs, for example a practice manager who handles the calendar but not the website. A doctor's limit to their own calendar holds even if their role is renamed." },
        { h: "Protect the accounts" },
        { p: "Each team member can turn on two-step sign-in with a code from an authenticator app. It's worth doing for everyone who can see patient details." },
      ],
      de: [
        { list: ["Inhaber: alles, auch Abonnement und Zahlung.", "Administrator: alles außer der Abrechnung.", "Empfang: Termine und Patienten der ganzen Praxis.", "Arzt: der eigene Kalender, und er kann Patientendaten einsehen."] },
        { h: "Eigene Rollen" },
        { p: "Inhaber und Administratoren können Rollen mit genau den Rechten anlegen, die eine Aufgabe braucht, etwa für eine Praxismanagerin, die den Kalender betreut, aber nicht die Website. Die Beschränkung eines Arztes auf seinen eigenen Kalender gilt auch, wenn seine Rolle umbenannt wird." },
        { h: "Konten schützen" },
        { p: "Jedes Teammitglied kann die Zwei-Faktor-Anmeldung mit einem Code aus einer Authenticator-App einschalten. Das lohnt sich für alle, die Patientendaten sehen." },
      ],
      ar: [
        { list: ["المالك: كل شيء، بما فيه الاشتراك والدفع.", "المدير: كل شيء ما عدا الاشتراك.", "الاستقبال: مواعيد العيادة كلها ومرضاها.", "الطبيب: تقويمه هو، ويمكنه الاطلاع على بيانات المرضى."] },
        { h: "أدوارك الخاصة" },
        { p: "يمكن للمالك والمدير إنشاء أدوار بالصلاحيات التي يحتاجها العمل بالضبط، مثلاً مديرة عيادة تدير التقويم دون الموقع. ويبقى الطبيب محصوراً بتقويمه حتى لو تغيّر اسم دوره." },
        { h: "احمِ الحسابات" },
        { p: "يستطيع كل عضو في الفريق تفعيل التحقق بخطوتين برمز من تطبيق مصادقة. ويستحق ذلك لكل من يرى بيانات المرضى." },
      ],
    },
    next: { href: "/solutions", label: { en: "See Clinicsy by role", de: "Clinicsy nach Rolle ansehen", ar: "شاهد Clinicsy حسب الدور" } },
  },
  {
    slug: "patient-language",
    kind: "post",
    date: "2026-12-02",
    topic: { en: "Languages", de: "Sprachen", ar: "اللغات" },
    title: { en: "Booking in the patient's language", de: "Buchen in der Sprache der Patienten", ar: "الحجز بلغة المريض" },
    summary: {
      en: "Arabic, German and English, right to left included: how Clinicsy handles languages on the website and in emails.",
      de: "Arabisch, Deutsch und Englisch, auch von rechts nach links: wie Clinicsy Sprachen auf der Website und in E-Mails behandelt.",
      ar: "العربية والألمانية والإنجليزية، مع الكتابة من اليمين إلى اليسار: كيف يتعامل Clinicsy مع اللغات في الموقع وفي الرسائل.",
    },
    body: {
      en: [
        { p: "A patient who can't read a clinic's website calls instead, or goes elsewhere. Clinicsy is built in Arabic, German and English from the start, for your team's dashboard and for your clinic's website." },
        { h: "On your website" },
        { p: "You write your website's texts in each language you turn on. The Starter plan shows up to two languages at once, the other plans all three. Arabic pages read from right to left, not as a mirrored copy of the German ones." },
        { h: "In the emails" },
        { p: "Confirmations, changes and reminders go out in the language the patient chose when they first booked, and Arabic emails are written right to left too." },
        { p: "Your team can use the dashboard in its own language, whatever language a patient books in." },
      ],
      de: [
        { p: "Wer die Website einer Praxis nicht lesen kann, ruft an oder geht woandershin. Clinicsy ist von Anfang an auf Arabisch, Deutsch und Englisch gebaut, für das Dashboard Ihres Teams und für die Website Ihrer Praxis." },
        { h: "Auf Ihrer Website" },
        { p: "Sie schreiben die Texte Ihrer Website in jeder Sprache, die Sie einschalten. Der Tarif Starter zeigt bis zu zwei Sprachen gleichzeitig, die anderen Tarife alle drei. Arabische Seiten laufen von rechts nach links und sind keine gespiegelte Kopie der deutschen." },
        { h: "In den E-Mails" },
        { p: "Bestätigungen, Änderungen und Erinnerungen gehen in der Sprache hinaus, die der Patient bei seiner ersten Buchung gewählt hat, und arabische E-Mails laufen ebenfalls von rechts nach links." },
        { p: "Ihr Team nutzt das Dashboard in seiner eigenen Sprache, egal in welcher Sprache ein Patient bucht." },
      ],
      ar: [
        { p: "المريض الذي لا يستطيع قراءة موقع العيادة يتصل بدلاً من الحجز، أو يذهب إلى غيرها. بُني Clinicsy بالعربية والألمانية والإنجليزية من البداية، للوحة تحكم فريقك ولموقع عيادتك." },
        { h: "في موقعك" },
        { p: "تكتب نصوص موقعك بكل لغة تفعّلها. تعرض الباقة الأساسية لغتين معاً كحد أقصى، والباقات الأخرى اللغات الثلاث. والصفحات العربية تُقرأ من اليمين إلى اليسار، لا كنسخة مقلوبة من الألمانية." },
        { h: "في الرسائل" },
        { p: "تصل رسائل التأكيد والتعديل والتذكير باللغة التي اختارها المريض في أول حجز له، والرسائل العربية مكتوبة من اليمين إلى اليسار أيضاً." },
        { p: "ويستخدم فريقك لوحة التحكم بلغته، مهما كانت اللغة التي يحجز بها المريض." },
      ],
    },
    next: { href: "/faq#start-languages", label: { en: "Languages in the FAQ", de: "Sprachen in den FAQ", ar: "اللغات في الأسئلة الشائعة" } },
  },
];

export const newest = (list: Article[]) => [...list].sort((a, b) => b.date.localeCompare(a.date));
export const findArticle = (slug: string) => articles.find((a) => a.slug === slug);

/** Reading time from the text in one language, at about 200 words a minute. */
export function readMinutes(a: Article, lang: Lang) {
  const words = a.body[lang].flatMap((b) => ("p" in b ? [b.p] : "h" in b ? [b.h] : "list" in b ? b.list : b.steps)).join(" ").split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
}

/**
 * "Expert insights" on the blog. Empty until a real person agrees in writing to be quoted;
 * the section stays hidden until then. Same rules as testimonials/data.ts.
 */
export type Insight = { id: string; name: string; role: L<string>; quote: string; lang: Lang; permissionDate: string };
export const insights: Insight[] = [];
