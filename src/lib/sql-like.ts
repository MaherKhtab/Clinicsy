/** ILIKE pattern that matches user input literally: escapes the LIKE metacharacters \ % and _. */
export function containsPattern(input: string): string {
  return "%" + input.replace(/[\\%_]/g, (c) => "\\" + c) + "%";
}
