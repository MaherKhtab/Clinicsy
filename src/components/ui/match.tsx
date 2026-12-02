import { fold } from "@/lib/text";

/** يميّز موضع المطابقة داخل النص. */
export function Match({ text, q }: { text: string; q: string }) {
  const needle = fold(q);
  if (!needle) return text;
  for (let start = 0; start < text.length; start++) {
    if (!fold(text.slice(start)).startsWith(needle)) continue;
    let end = start + 1;
    while (end < text.length && fold(text.slice(start, end)).length < needle.length) end++;
    while (end < text.length && /[ً-ٰٕ]/.test(text.charAt(end))) end++;
    return <>{text.slice(0, start)}<mark className="rounded-sm bg-sky text-ink">{text.slice(start, end)}</mark>{text.slice(end)}</>;
  }
  return text;
}
