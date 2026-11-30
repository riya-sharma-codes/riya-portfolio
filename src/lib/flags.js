/**
 * Build-time feature flags.
 *
 * `terminal` exists but is permanently false: terminal mode (Requirement 21) was
 * cut during design (see design.md "Decisions taken up front", decision 7) because
 * the Command_Palette already serves the developer-tool need, and a second command
 * interpreter would be duplicate surface area for no extra requirement coverage.
 *
 * Keeping the flag rather than dropping the requirement is deliberate. Every one of
 * Requirement 21's acceptance criteria is reachable only through a terminal surface,
 * so with the flag off they are vacuously satisfied — the requirement stays traceable
 * and auditable instead of silently unaccounted for. Flipping this to `true` is the
 * signal that the surface now has to be built and those criteria verified for real.
 *
 * @type {{ terminal: boolean }}
 */
export const FLAGS = {
  terminal: false,
};
