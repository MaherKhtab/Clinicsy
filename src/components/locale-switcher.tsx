import { setLocaleAction } from "@/app/(auth)/actions";
import type { Locale } from "@/lib/i18n/dictionaries";

const LABELS: Record<Locale, string> = { ar: "العربية", de: "Deutsch", en: "English" };

export function LocaleSwitcher({ current, next = "/" }: { current: Locale; next?: string }) {
  return (
    <form action={setLocaleAction} className="flex items-center gap-1 text-sm">
      <input type="hidden" name="next" value={next} />
      {(Object.keys(LABELS) as Locale[]).map((l) => (
        <button key={l} name="locale" value={l} type="submit" aria-pressed={l === current}
          className={`rounded px-2 py-1 ${l === current ? "bg-slate-800 text-white" : "text-slate-700 hover:bg-slate-200"}`}>
          {LABELS[l]}
        </button>
      ))}
    </form>
  );
}
