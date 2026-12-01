/** ترتيب صفحة 8 من الـ Blueprint. */
export const tabs = ["overview", "data", "users", "billing", "site", "usage", "log", "support", "state"] as const;
export type Tab = (typeof tabs)[number];
export const isTab = (v: string): v is Tab => (tabs as readonly string[]).includes(v);
