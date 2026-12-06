/** Reads BRAINZAP_REQUIRE_APPROVED. Anything but 1/0/unset fails loudly, so "true" cannot silently disable the gate. */
export function requireApprovedFromEnv(value: string | undefined): boolean {
  if (value === undefined || value === '' || value === '0') return false;
  if (value === '1') return true;
  throw new Error(`Invalid BRAINZAP_REQUIRE_APPROVED="${value}"; use 1 or 0`);
}
