import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getActor, getState } from "@/features/clinics/store";
import { UserPage } from "@/features/platform/users";

type Props = { params: Promise<{ id: string }> };

async function find(params: Props["params"]) {
  const [{ id }, state] = await Promise.all([params, getState()]);
  return { state, item: state.platform.persons.find((x) => x.id === id) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { item } = await find(params);
  return item ? { title: item.name } : {};
}

export default async function Page({ params }: Props) {
  const [{ state, item }, actor] = await Promise.all([find(params), getActor()]);
  if (!item) notFound();
  return <UserPage state={state} actor={actor} person={item} />;
}
