/**
 * Facts about the people and company behind Clinicsy, shown on /about. Every slot starts empty
 * and its section stays hidden until it is filled in with real details: nothing here is invented.
 */
export type Lang = "ar" | "de" | "en";

export type TeamMember = {
  /** Stable id, e.g. "sara-founder". */
  id: string;
  name: string;
  /** Role in each language the page is shown in. */
  role: Record<Lang, string>;
  /** Optional photo under /public, e.g. "/team/sara.jpg". Shown only with the person's consent. */
  photo?: string;
};

export const about: {
  /** Why Clinicsy was started, in the founders' words: one or more paragraphs per language. */
  story: Record<Lang, string[]> | null;
  /** Year the company was founded, e.g. "2026". */
  founded: string | null;
  /** City (and district, optionally) the team works from. Never a street address. */
  location: Record<Lang, string> | null;
  team: TeamMember[];
} = {
  story: null,
  founded: null,
  location: null,
  team: [],
};
