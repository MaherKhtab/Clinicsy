"use client";

import { Direction, Tooltip as Primitive } from "radix-ui";
import type { ReactNode } from "react";

/** يظهر باتجاه المحتوى: يسار القائمة في العربية ويمينها في اللاتينية. */
export function Tooltip({ label, enabled = true, children }: { label: string; enabled?: boolean; children: ReactNode }) {
  const dir = Direction.useDirection();
  return (
    <Primitive.Root open={enabled ? undefined : false}>
      <Primitive.Trigger asChild>{children}</Primitive.Trigger>
      <Primitive.Portal>
        <Primitive.Content side={dir === "rtl" ? "left" : "right"} sideOffset={12} className="z-50 rounded-lg bg-ink px-3 py-1.5 text-sm text-ground">
          {label}
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
