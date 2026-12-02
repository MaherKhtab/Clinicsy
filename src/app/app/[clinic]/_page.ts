import "server-only";
import { getClinicContext } from "@/modules/auth/session";
import { getI18n } from "@/lib/i18n/server";
import { formMessages } from "@/lib/i18n/messages";

export async function pageContext(params: Promise<{ clinic: string }>) {
  const { clinic: slug } = await params;
  const ctx = await getClinicContext(slug);
  const i18n = await getI18n();
  return { slug, ctx, i18n, t: i18n.t, msgs: formMessages(i18n, "common.saved"), base: `/app/${slug}` };
}
