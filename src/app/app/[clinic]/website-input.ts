import { themeSchema, type Theme } from "@/modules/website/sections";

/** Colours & typography form: one of the fixed palettes and a font (no free colours: themes cannot inject CSS). */
export function themeFromForm(fd: FormData): Theme {
  return themeSchema.parse({ preset: fd.get("preset"), font: fd.get("font") ?? "sans" });
}
