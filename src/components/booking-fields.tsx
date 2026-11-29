"use client";

import { useState } from "react";
import { SlotPicker, type SlotPickerLabels } from "./slot-picker";

export interface BookingOption { id: string; name: string }
export interface BookingServiceOption extends BookingOption { doctorIds: string[]; durationMinutes: number }

/** Branch → service → doctor selects driving a live SlotPicker. */
export function BookingFields({
  endpoint, branches, services, doctors, timezone, intlLocale, labels, initialDate, fixed,
}: {
  endpoint: string;
  branches: BookingOption[];
  services: BookingServiceOption[];
  doctors: BookingOption[];
  timezone: string;
  intlLocale: string;
  labels: SlotPickerLabels & { branch: string; service: string; doctor: string; anyDoctor: string };
  initialDate: string;
  /** reschedule mode: branch/service/doctor fixed */
  fixed?: { branchId: string; serviceId: string; doctorId: string; exclude: string };
}) {
  const [branchId, setBranchId] = useState(fixed?.branchId ?? branches[0]?.id ?? "");
  const [serviceId, setServiceId] = useState(fixed?.serviceId ?? services[0]?.id ?? "");
  const [doctorId, setDoctorId] = useState(fixed?.doctorId ?? "");
  const svc = services.find((s) => s.id === serviceId);
  const doctorOptions = doctors.filter((d) => !svc || svc.doctorIds.includes(d.id));
  return (
    <div className="space-y-3">
      {!fixed && (
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">{labels.branch}</span>
            <select name="branchId" value={branchId} onChange={(e) => setBranchId(e.target.value)} className="input">
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">{labels.service}</span>
            <select name="serviceId" value={serviceId} onChange={(e) => { setServiceId(e.target.value); setDoctorId(""); }} className="input">
              {services.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.durationMinutes}′)</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">{labels.doctor}</span>
            <select name="doctorId" value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className="input">
              <option value="">{labels.anyDoctor}</option>
              {doctorOptions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>
        </div>
      )}
      <SlotPicker
        endpoint={endpoint}
        params={{ branchId, serviceId, doctorId, ...(fixed ? { exclude: fixed.exclude } : {}) }}
        timezone={timezone}
        intlLocale={intlLocale}
        labels={labels}
        initialDate={initialDate}
      />
    </div>
  );
}
