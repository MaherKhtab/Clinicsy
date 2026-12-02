"use server";

import { revalidatePath } from "next/cache";
import { getActor, getState } from "@/features/clinics/store";
import { run } from "./commands";
import { commandSchemas, isCmd, type Cmd, type Input } from "./contract";

export type PlatformState = { errors: Record<string, string>; values: Record<string, string>; block?: string; done?: boolean; id?: string; attempt: number };

/** المربعات المتعددة تصل باسم ينتهي بـ [] وتُجمع في قيمة واحدة. */
function read(form: FormData) {
  const values: Record<string, string> = {};
  for (const [key, value] of form) {
    if (typeof value !== "string" || key.startsWith("$")) continue;
    const name = key.replace(/\[\]$/, "");
    values[name] = key.endsWith("[]") && values[name] ? `${values[name]},${value}` : value;
  }
  return values;
}

export async function platformAction(prev: PlatformState, form: FormData): Promise<PlatformState> {
  const { cmd = "", ...values } = read(form);
  const attempt = prev.attempt + 1;
  if (!isCmd(cmd)) return { errors: {}, values, block: "notFound", attempt };
  const parsed = commandSchemas[cmd].safeParse(values);
  if (!parsed.success) return { errors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])), values, attempt };
  const result = run(await getState(), await getActor(), cmd, parsed.data as Input<Cmd>);
  if (!result.ok) return "block" in result ? { errors: {}, values, block: result.block, attempt } : { errors: result.errors, values, attempt };
  revalidatePath("/owner", "layout");
  return { errors: {}, values: {}, done: true, id: result.id, attempt };
}
