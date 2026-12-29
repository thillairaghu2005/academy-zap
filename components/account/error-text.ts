/** API and demo errors both carry a readable message. */
export function errorText(error: unknown, fallback = "Please try again later."): string {
  return error instanceof Error ? error.message : fallback;
}
