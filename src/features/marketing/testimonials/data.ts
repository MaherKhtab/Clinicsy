/**
 * Reviews from real clinics, shown on /testimonials. Empty until real ones are added.
 *
 * Add a review only when:
 *  - it comes from a clinic that really uses Clinicsy,
 *  - the person agreed in writing to having their name, role, clinic and words published,
 *  - the text is theirs (shortening is fine; rewording is not).
 *
 * The quote is shown in the language it was written in (`lang`); it is never machine-translated.
 */
export type Testimonial = {
  /** Stable id, e.g. "riverside-dental-2027". */
  id: string;
  quote: string;
  /** Language the quote was written in. */
  lang: "ar" | "de" | "en";
  name: string;
  /** Their role at the clinic, in the quote's language, e.g. "Practice owner". */
  role: string;
  clinic: string;
  /** City or district only, never a street address. Optional. */
  city?: string;
  specialty?: "dental" | "derma" | "eye" | "physio" | "kids" | "general";
  /** Since when the clinic uses Clinicsy (ISO date), shown as month and year. Optional. */
  since?: string;
  /** Date the written permission was given (ISO). Kept as a record; not shown on the page. */
  permissionDate: string;
};

export const testimonials: Testimonial[] = [];
