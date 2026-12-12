import { describe, expect, it } from "vitest";
import { bookingFromForm, cancelFromForm, rescheduleFromForm } from "@/app/app/[clinic]/appointment-input";

const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const UUID = "3f0609d4-ae54-4bb7-a2ef-560775a8baf6";

describe("staff booking form", () => {
  it("passes the channel and the request id, dropping unknown values", () => {
    expect(bookingFromForm({ source: "phone", requestId: UUID })).toEqual({ source: "phone", requestId: UUID });
    expect(bookingFromForm({ source: "public", requestId: "x" })).toEqual({ source: "staff", requestId: undefined });
    expect(bookingFromForm({})).toEqual({ source: "staff", requestId: undefined });
  });
});

describe("cancel form", () => {
  it("passes the reason and the note", () => {
    expect(cancelFromForm(fd({ reason: "doctor", note: " Krank " }))).toEqual({ reason: "doctor", note: "Krank" });
    expect(cancelFromForm(fd({ note: "" }))).toEqual({ reason: "other", note: null });
    expect(cancelFromForm(fd({ reason: "expired" }))).toEqual({ reason: "other", note: null });
  });
});

describe("reschedule form", () => {
  it("reads the start and the doctor of the picked slot", () => {
    expect(rescheduleFromForm(fd({ slot: `2026-12-14T08:00:00.000Z|${UUID}` }))).toEqual({ start: new Date("2026-12-14T08:00:00.000Z"), doctorId: UUID });
    expect(rescheduleFromForm(fd({ slot: "2026-12-14T08:00:00.000Z|" }))).toEqual({ start: new Date("2026-12-14T08:00:00.000Z"), doctorId: undefined });
    expect(() => rescheduleFromForm(fd({}))).toThrow(/slot_required/);
  });
});

describe("review fixes: search text and appointment ids", () => {
  it("keeps a search of at least two characters, trimmed and capped at 80", async () => {
    const { apSearchValue } = await import("@/app/app/[clinic]/appointment-input");
    expect(apSearchValue("a")).toBe("");
    expect(apSearchValue("  7 ")).toBe("");
    expect(apSearchValue("  Maria ")).toBe("Maria");
    expect(apSearchValue("x".repeat(100))).toHaveLength(80);
  });
  it("accepts only UUIDs as appointment ids", async () => {
    const { isAppointmentId } = await import("@/app/app/[clinic]/appointment-input");
    expect(isAppointmentId("abc")).toBe(false);
    expect(isAppointmentId("a6768e5e-54ed-496e-85ef-d7449233eb4c")).toBe(true);
  });
});
