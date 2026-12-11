/** The h1 and its one-line lead at the top of every auth page. */
export function AuthTitle({ title, lead }: { title: string; lead?: string }) {
  return (
    <div className="mb-8">
      <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance md:text-4xl">{title}</h1>
      {lead && <p className="mt-3 leading-relaxed text-muted">{lead}</p>}
    </div>
  );
}

export const notice = "mb-6 rounded-xl bg-good px-4 py-3 text-good-ink";
export const textLink = "font-medium text-primary underline-offset-4 hover:underline";
