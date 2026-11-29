import type { DictKey } from "@/lib/i18n/dictionaries";

const STEPS: DictKey[] = ["onb.clinic", "onb.branch", "onb.service", "onb.doctor", "onb.website"];

export function OnboardingSteps({ current, t }: { current: number; t: (k: DictKey, v?: Record<string, string | number>) => string }) {
  return (
    <div className="mb-6">
      <p className="mb-2 text-sm text-slate-600">{t("onb.step", { n: Math.min(current, 5) })}</p>
      <ol className="flex flex-wrap gap-2">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i + 1 === current ? "step" : undefined}
            className={`rounded-full px-3 py-1 text-xs font-medium ${i + 1 < current ? "bg-emerald-100 text-emerald-800" : i + 1 === current ? "bg-teal-700 text-white" : "bg-slate-200 text-slate-600"}`}>
            {i + 1}. {t(s)}
          </li>
        ))}
      </ol>
    </div>
  );
}
