/** يوحّد الهمزات والتاء المربوطة والتشكيل، فيجد «الامل» عيادة «الأمل». */
export const fold = (s: string) =>
  s.toLocaleLowerCase().normalize("NFD").replace(/[̀-ًͯ-ٰٕ]/g, "").replace(/ى/g, "ي").replace(/ة/g, "ه");
