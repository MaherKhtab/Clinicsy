/**
 * The company behind Clinicsy, as the imprint and privacy policy name it.
 * Fill in the real details before launch. A field left as null shows an
 * "Added before launch" label on /legal instead of an invented value.
 */
export const company: Record<"name" | "address" | "representative" | "email" | "register" | "vatId" | "content" | "hosting" | "emailProvider", string | null> = {
  name: null, // legal name with legal form, e.g. "Example GmbH"
  address: null, // street, postcode and city
  representative: null, // managing director(s)
  email: null, // contact address for legal and privacy requests
  register: null, // register court and number
  vatId: null,
  content: null, // person responsible for content (§ 18 MStV)
  hosting: null, // hosting provider's name
  emailProvider: null, // the SMTP / email service provider's name
};

/** Date the legal texts were last changed (ISO). */
export const LEGAL_UPDATED = "2026-12-02";
