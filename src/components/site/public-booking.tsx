"use client";

import { useState } from "react";
import { SlotPicker } from "../slot-picker";

export interface PublicBookingProps {
  slug: string;
  branches: { id: string; name: string; timezone: string }[];
  services: { id: string; name: string; durationMinutes: number; doctorIds: string[] }[];
  doctors: { id: string; displayName: string }[];
  initialServiceId?: string;
  initialDate: string;
  intlLocale: string;
  locale: "ar" | "de" | "en";
  primary: string;
  t: Record<
    "chooseService" | "doctor" | "anyDoctor" | "branch" | "date" | "slots" | "loading" | "noSlots" | "error" | "details" |
    "fullName" | "email" | "phone" | "note" | "consent" | "marketing" | "book" | "booked" | "bookedHint" | "manage" | "slotTaken", string>;
}

/** Public, account-less booking flow. The server re-validates everything inside a transaction. */
export function PublicBooking(p: PublicBookingProps) {
  const [branchId, setBranchId] = useState(p.branches[0]?.id ?? "");
  const [serviceId, setServiceId] = useState(p.initialServiceId && p.services.some((s) => s.id === p.initialServiceId) ? p.initialServiceId : p.services[0]?.id ?? "");
  const [doctorId, setDoctorId] = useState("");
  const [status, setStatus] = useState<{ kind: "idle" | "sending" | "error" | "done"; message?: string; token?: string; startsAt?: string }>({ kind: "idle" });
  const [pickerKey, setPickerKey] = useState(0);
  const svc = p.services.find((s) => s.id === serviceId);
  const tz = p.branches.find((b) => b.id === branchId)?.timezone ?? "UTC";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const slot = String(fd.get("slot") ?? "");
    if (!slot) return;
    const [startsAt, slotDoctor] = slot.split("|");
    setStatus({ kind: "sending" });
    const res = await fetch(`/api/public/${p.slug}/book`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        branchId, serviceId, doctorId: slotDoctor || doctorId || null, startsAt,
        patient: {
          fullName: fd.get("fullName"), email: fd.get("email"), phone: fd.get("phone") || "",
          preferredLocale: p.locale, consentMarketing: fd.get("marketing") === "on",
        },
        patientNote: fd.get("note") || undefined,
        consentPrivacy: fd.get("consent") === "on",
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok) setStatus({ kind: "done", token: body.manageToken, startsAt: body.startsAt });
    else {
      setStatus({ kind: "error", message: body.error === "SLOT_UNAVAILABLE" ? p.t.slotTaken : p.t.error });
      if (body.error === "SLOT_UNAVAILABLE") setPickerKey((k) => k + 1);
    }
  }

  if (status.kind === "done") {
    const when = new Intl.DateTimeFormat(p.intlLocale, { timeZone: tz, dateStyle: "full", timeStyle: "short" }).format(new Date(status.startsAt!));
    return (
      <div className="rounded-xl bg-white p-6 shadow-sm" role="status" data-testid="booking-confirmed">
        <h2 className="text-xl font-semibold">{p.t.booked}</h2>
        <p className="mt-2">{svc?.name} · {when}</p>
        <p className="mt-4 text-sm">{p.t.bookedHint}</p>
        <a className="mt-2 inline-block font-medium underline" style={{ color: p.primary }} href={`/manage/${status.token}`} data-testid="manage-link">{p.t.manage}</a>
      </div>
    );
  }

  const doctorOptions = p.doctors.filter((d) => svc?.doctorIds.includes(d.id));
  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl bg-white p-6 shadow-sm">
      <div className="grid gap-3 sm:grid-cols-3">
        {p.branches.length > 1 && (
          <label className="block text-sm">{p.t.branch}
            <select className="input mt-1" value={branchId} onChange={(e) => setBranchId(e.target.value)}>{p.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
          </label>
        )}
        <label className="block text-sm">{p.t.chooseService}
          <select name="service" className="input mt-1" value={serviceId} onChange={(e) => { setServiceId(e.target.value); setDoctorId(""); }}>
            {p.services.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.durationMinutes}′)</option>)}
          </select>
        </label>
        <label className="block text-sm">{p.t.doctor}
          <select className="input mt-1" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
            <option value="">{p.t.anyDoctor}</option>
            {doctorOptions.map((d) => <option key={d.id} value={d.id}>{d.displayName}</option>)}
          </select>
        </label>
      </div>
      <SlotPicker key={pickerKey} endpoint={`/api/public/${p.slug}/slots`} params={{ branchId, serviceId, doctorId }}
        timezone={tz} intlLocale={p.intlLocale} initialDate={p.initialDate}
        labels={{ date: p.t.date, slots: p.t.slots, loading: p.t.loading, empty: p.t.noSlots, error: p.t.error }} />
      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="mb-2 font-medium">{p.t.details}</legend>
        <label className="block text-sm">{p.t.fullName}<input name="fullName" required minLength={2} autoComplete="name" className="input mt-1" /></label>
        <label className="block text-sm">{p.t.email}<input name="email" type="email" required autoComplete="email" className="input mt-1" /></label>
        <label className="block text-sm">{p.t.phone}<input name="phone" autoComplete="tel" className="input mt-1" /></label>
      </fieldset>
      <label className="block text-sm">{p.t.note}<textarea name="note" maxLength={500} className="input mt-1" /></label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="consent" required className="mt-1" /> {p.t.consent}</label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="marketing" className="mt-1" /> {p.t.marketing}</label>
      {status.kind === "error" && <p role="alert" className="alert-error">{status.message}</p>}
      <button type="submit" disabled={status.kind === "sending"} className="rounded-lg px-6 py-3 font-medium text-white disabled:opacity-60" style={{ background: p.primary }}>{p.t.book}</button>
    </form>
  );
}
