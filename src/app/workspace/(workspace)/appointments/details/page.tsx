import { redirect } from "next/navigation";
import { scope, upcoming } from "@/features/clinic-app/compute";
import { requireCurrent } from "@/features/clinic-app/store";

/** مدخل «تفاصيل الموعد» من القائمة الجانبية: يفتح الموعد التالي، أو القائمة إن لم يوجد. */
export default async function Page() {
  const { member, workspace } = await requireCurrent();
  const next = upcoming(scope(workspace, member), "30d")[0];
  redirect(next ? `/workspace/appointments/${next.id}` : "/workspace/appointments");
}
