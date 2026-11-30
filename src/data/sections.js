/**
 * Page section registry.
 *
 * Single source of truth so `SectionLabel`, the climber markers, Command_Palette
 * navigation and `sitemap.xml` generation can never drift out of sync.
 */

/**
 * @typedef {Object} Section
 * @property {string} id     Stable slug, also the in-page anchor target
 * @property {string} index  Two-digit ordinal shown beside the label
 * @property {string} label  Human-readable section name
 */

/** @type {Section[]} */
export const SECTIONS = [
  { id: "profile", index: "01", label: "Profile" },
  { id: "work", index: "02", label: "Production Systems" },
  { id: "experience", index: "03", label: "Experience" },
  { id: "skills", index: "04", label: "Technical Stack" },
  { id: "contact", index: "05", label: "Contact" },
];

/**
 * Look up a section by id.
 *
 * Throws on an unknown id because every call site is a hardcoded literal — a
 * silent `undefined` would surface as a blank label at render time instead.
 *
 * @param {string} id
 * @returns {Section}
 */
export function section(id) {
  const match = SECTIONS.find((s) => s.id === id);
  if (!match) throw new Error(`[sections] unknown section id: ${id}`);
  return match;
}
