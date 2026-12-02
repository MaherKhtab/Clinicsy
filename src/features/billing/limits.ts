export type PlanLimits = { doctors: number; branches: number; storageMb: number; customDomain: boolean };

/** حدود البيانات التجريبية. الحدود الحالية بعد التعديل في state.plans. مطابقة لـ db/migrations/0003_reference_data.sql. */
const limits = {
  starter: { doctors: 3, branches: 1, storageMb: 2048, customDomain: false },
  professional: { doctors: 10, branches: 1, storageMb: 10240, customDomain: true },
  multi_location: { doctors: 50, branches: 10, storageMb: 51200, customDomain: true },
} satisfies Record<string, PlanLimits>;

export type PlanKey = keyof typeof limits;
/** المفاتيح الثلاثة معروفة دائماً، وأي مفتاح آخر (مثل خطة متوقفة) قد لا يكون له حد. */
export const planLimits: Record<string, PlanLimits | undefined> & Record<PlanKey, PlanLimits> = limits;
