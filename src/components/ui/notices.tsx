"use client";

import { useEffect, useState } from "react";

const EVENT = "clinicsy:notice";
export const notify = (text: string) => window.dispatchEvent(new CustomEvent(EVENT, { detail: text }));

/** رسالة نجاح تبقى بعد اختفاء السطر أو النافذة التي نُفّذ منها الإجراء. */
export function Notices() {
  const [notice, setNotice] = useState<{ id: number; text: string } | null>(null);
  useEffect(() => {
    let n = 0;
    const show = (e: Event) => {
      setNotice({ id: ++n, text: (e as CustomEvent<string>).detail });
      // الزر الذي بدأ الإجراء قد يختفي مع سطره، فلا يضيع مكان مستخدم لوحة المفاتيح.
      window.setTimeout(() => {
        if (document.activeElement === document.body) document.getElementById("content")?.focus({ preventScroll: true });
      }, 400);
    };
    window.addEventListener(EVENT, show);
    return () => window.removeEventListener(EVENT, show);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(t);
  }, [notice]);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-24 z-[60] flex justify-center lg:bottom-6">
      {notice && <p key={notice.id} data-notice className="max-w-xl rounded-xl bg-ink px-5 py-3 text-ground">{notice.text}</p>}
    </div>
  );
}
