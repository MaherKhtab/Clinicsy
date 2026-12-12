/** Illustrations of the two home cards, drawn in the Care colours (no image assets). Decorative only. */

export function SiteArt() {
  return (
    <div aria-hidden="true" className="relative mx-auto w-52 rotate-[-3deg] rounded-xl border border-line bg-paper p-2.5 shadow-[0_24px_40px_-28px_color-mix(in_oklab,var(--ink)_70%,transparent)]">
      <div className="flex gap-1">
        {[0, 1, 2].map((i) => <span key={i} className="size-1.5 rounded-full bg-line" />)}
      </div>
      <div className="mt-2 rounded-lg bg-sky p-2.5">
        <span className="block h-2 w-20 rounded-full bg-primary/70" />
        <span className="mt-1.5 block h-1.5 w-28 rounded-full bg-paper" />
        <span className="mt-2.5 inline-block rounded-md bg-primary px-2 py-0.5 text-[9px] font-medium text-on-primary">احجز</span>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className="grid h-9 place-items-center rounded-md bg-ground">
            <span className="size-3 rounded-full bg-good" />
          </span>
        ))}
      </div>
      <span className="absolute -end-4 -top-3 grid size-9 rotate-[8deg] place-items-center rounded-xl bg-primary text-lg font-semibold text-on-primary shadow-lg">+</span>
    </div>
  );
}

export function DomainArt() {
  return (
    <div aria-hidden="true" className="relative mx-auto w-56">
      <div className="rounded-2xl border border-line bg-paper/70 px-3 pt-3 pb-8">
        <div dir="ltr" className="flex items-center gap-2 rounded-full border border-line bg-paper px-3 py-2 shadow-[0_16px_30px_-22px_color-mix(in_oklab,var(--ink)_70%,transparent)]">
          <span className="text-xs font-medium text-ink">www.</span>
          <span className="h-2 flex-1 rounded-full bg-sky" />
          <span className="text-xs font-medium text-ink">.com</span>
        </div>
      </div>
      <svg viewBox="0 0 24 24" className="absolute end-8 bottom-1 size-8 rotate-[-12deg] drop-shadow" fill="var(--ink)" stroke="var(--paper)" strokeWidth="1.5">
        <path d="M4 3l16 7-7 2-3 7z" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
