"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { actionSchema, createSchema } from "./contract";
import { applyAction, createClinic } from "./rules";
import { getActor, getState } from "./store";

export type FormState = { errors: Record<string, string>; values: Record<string, string>; done?: boolean; attempt: number };

const read = (form: FormData) => Object.fromEntries([...form].filter((e): e is [string, string] => typeof e[1] === "string" && !e[0].startsWith("$")));

export async function createClinicAction(prev: FormState, form: FormData): Promise<FormState> {
  const values = read(form);
  const fail = (errors: FormState["errors"]) => ({ errors, values, attempt: prev.attempt + 1 });
  const parsed = createSchema.safeParse(values);
  if (!parsed.success) return fail(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
  const result = createClinic(await getState(), parsed.data, await getActor());
  if (result.error === "permission") return fail({ form: "permission" });
  if (result.error) return fail(result.error === "plan" ? { planId: "plan" } : { email: "emailTaken" });
  revalidatePath("/owner", "layout");
  redirect(`/owner/clinics/${result.id}?created=1`);
}

/** الصلاحية والتأكيد والسبب تُفحص هنا من جديد، ولا يُعتمد على تعطيل الزر في الواجهة. */
export async function clinicAction(prev: FormState, form: FormData): Promise<FormState> {
  const values = read(form);
  const fail = (errors: FormState["errors"]) => ({ errors, values, attempt: prev.attempt + 1 });
  const parsed = actionSchema.safeParse(values);
  if (!parsed.success) return fail(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
  const { clinicId, kind, reason, confirm } = parsed.data;
  const state = await getState();
  if (confirm !== state.profiles[clinicId]?.code) return fail({ confirm: "confirm" });
  const block = applyAction(state, clinicId, kind, reason, await getActor());
  if (block) return fail({ form: block });
  revalidatePath("/owner", "layout");
  return { errors: {}, values: {}, done: true, attempt: prev.attempt + 1 };
}
