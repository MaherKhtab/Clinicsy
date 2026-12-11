"use client";

import { useState } from "react";
import { TextField } from "./wizard-form";

/** Latin letters, digits and dashes, as slugSchema accepts; empty for a name in another script. */
export function slugify(name: string) {
  return name
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
    .slice(0, 40).replace(/-+$/, "");
}

/**
 * Clinic name and web address. The address follows the name until the owner types in it,
 * and the hint shows the site's address as it will be.
 */
export function ClinicIdentity({ labels, domain }: { labels: { name: string; slug: string; hint: string }; domain: string }) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [edited, setEdited] = useState(false);
  const shown = edited ? slug : slugify(name);
  const url = `${shown || "…"}.${domain}`;
  return (
    <>
      <TextField
        name="name"
        label={labels.name}
        autoComplete="organization"
        autoFocus
        maxLength={120}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <TextField
        name="slug"
        label={labels.slug}
        ltr
        autoCapitalize="none"
        spellCheck={false}
        maxLength={40}
        value={shown}
        onChange={(e) => { setEdited(true); setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "")); }}
        hint={labels.hint.split("{url}").flatMap((part, i) => (i ? [<bdi key={i} dir="ltr" className="font-medium text-ink">{url}</bdi>, part] : [part]))}
      />
    </>
  );
}
