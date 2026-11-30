/**
 * Command_Palette derivation — pure, DOM-free, so Property 14 (derivation
 * completeness) and Property 15 (filter soundness and completeness) can be
 * quantified over without a renderer.
 *
 * `buildCommands(deps)` returns one flat array of command descriptors derived
 * from the data layer (R14.10) — never a hand-written list. Every descriptor
 * carries a prebuilt lowercase `searchText`, so `filterCommands` has a single
 * substring definition instead of matching field by field (R14.3).
 *
 * The module stays pure by taking every side effect as a callback on `deps`:
 * it builds `action` thunks but never touches the DOM, the clipboard, history
 * or analytics itself. The palette supplies those callbacks; a property test
 * supplies no-ops.
 */
import { PROJECTS } from "../data/projects.js";
import { SECTIONS } from "../data/sections.js";
import { PROFILE, RESUME } from "../data/content.js";

/**
 * A single command the palette can list, filter and execute.
 *
 * @typedef {Object} Command
 * @property {string} id            Stable DOM id for the rendered row
 * @property {string} key           Stable logical key (unique within the list)
 * @property {"project"|"section"|"action"} kind  Drives the row icon/metadata
 * @property {string} group         Group heading: "PROJECTS" | "SECTIONS" | "ACTIONS"
 * @property {string} title         Primary label shown to the visitor
 * @property {string} [sub]         Secondary label
 * @property {string} searchText    Prebuilt lowercase haystack for {@link filterCommands}
 * @property {() => void} action    Side-effecting thunk; closes over `deps`
 * @property {string} [targetId]    Project or section id this command resolves to
 */

/**
 * The callbacks and state the derived commands close over. Passing these in
 * keeps the module free of the DOM, the clipboard, history and analytics, so it
 * can be exercised by a property test with no-op dependencies.
 *
 * @typedef {Object} CommandDeps
 * @property {(id: string) => void} onSelectProject   Select a Project_Record (R14.2)
 * @property {(id: string) => void} onNavigateSection Scroll to a page section (R14.2)
 * @property {() => void} onToggleTheme               Toggle light / dark
 * @property {() => void} onCopyEmail                 Copy the contact email
 * @property {() => void} onDownloadResume            Trigger the résumé download
 * @property {() => void} onOpenGithub                Open the GitHub profile
 * @property {() => void} onOpenLinkedin              Open the LinkedIn profile
 * @property {() => void} onStartTour                 Start Tour_Mode
 * @property {() => void} onCopyProjectLink           Copy the selected project's deep link
 * @property {() => void} onOpenShortcuts             Open the Shortcut_Sheet
 */

/**
 * Lowercase and join a set of fields into one search haystack. Empty and
 * nullish fields drop out so a missing subtitle never leaks "undefined" into
 * the match text.
 *
 * @param {...(string|null|undefined|string[])} fields
 * @returns {string}
 */
function searchText(...fields) {
  return fields
    .flat()
    .filter((field) => typeof field === "string" && field.length > 0)
    .join(" ")
    .toLowerCase();
}

/**
 * Derive the full command list from the data layer (R14.2, R14.10).
 *
 * Order is Projects → Sections → Actions, matching the palette's group order.
 * Every command is derived: one per Project_Record, one per Section, then the
 * fixed action set. No command is hand-listed against a specific project or
 * section, so a new entry in either data array appears automatically.
 *
 * @param {CommandDeps} deps
 * @returns {Command[]}
 */
export function buildCommands(deps) {
  /** @type {Command[]} */
  const commands = [];

  // Projects — searchable over title, subtitle and tech list (R14.3).
  for (const project of PROJECTS) {
    commands.push({
      id: `palette-proj-${project.id}`,
      key: `project:${project.id}`,
      kind: "project",
      group: "PROJECTS",
      title: project.title,
      sub: project.subtitle,
      searchText: searchText(project.title, project.subtitle, project.tech),
      targetId: project.id,
      action: () => deps.onSelectProject(project.id),
    });
  }

  // Sections — one navigation command per registered section.
  for (const sec of SECTIONS) {
    commands.push({
      id: `palette-sec-${sec.id}`,
      key: `section:${sec.id}`,
      kind: "section",
      group: "SECTIONS",
      title: sec.label,
      sub: `Jump to section ${sec.index}`,
      searchText: searchText(sec.label, "section", sec.index),
      targetId: sec.id,
      action: () => deps.onNavigateSection(sec.id),
    });
  }

  // Actions — the fixed command set of R14.2. GitHub and LinkedIn are listed
  // only when the profile records a URL, so a null `github` never renders a
  // dead command.
  commands.push({
    id: "palette-action-theme",
    key: "action:theme",
    kind: "action",
    group: "ACTIONS",
    title: "Toggle theme",
    searchText: searchText("toggle theme light dark"),
    action: () => deps.onToggleTheme(),
  });

  commands.push({
    id: "palette-action-copy-email",
    key: "action:copy-email",
    kind: "action",
    group: "ACTIONS",
    title: "Copy email address",
    searchText: searchText("copy email address", PROFILE.email),
    action: () => deps.onCopyEmail(),
  });

  commands.push({
    id: "palette-action-resume",
    key: "action:resume",
    kind: "action",
    group: "ACTIONS",
    title: "Download résumé",
    sub: "PDF",
    searchText: searchText("download resume cv pdf"),
    action: () => deps.onDownloadResume(),
  });

  if (PROFILE.github) {
    commands.push({
      id: "palette-action-github",
      key: "action:github",
      kind: "action",
      group: "ACTIONS",
      title: "Open GitHub profile",
      searchText: searchText("open github profile code repository"),
      action: () => deps.onOpenGithub(),
    });
  }

  if (PROFILE.linkedin) {
    commands.push({
      id: "palette-action-linkedin",
      key: "action:linkedin",
      kind: "action",
      group: "ACTIONS",
      title: "Open LinkedIn profile",
      searchText: searchText("open linkedin profile"),
      action: () => deps.onOpenLinkedin(),
    });
  }

  commands.push({
    id: "palette-action-tour",
    key: "action:tour",
    kind: "action",
    group: "ACTIONS",
    title: "Start guided tour",
    searchText: searchText("start guided tour mode presentation"),
    action: () => deps.onStartTour(),
  });

  commands.push({
    id: "palette-action-copy-link",
    key: "action:copy-link",
    kind: "action",
    group: "ACTIONS",
    title: "Copy project link",
    searchText: searchText("copy project link url share deep link"),
    action: () => deps.onCopyProjectLink(),
  });

  commands.push({
    id: "palette-action-shortcuts",
    key: "action:shortcuts",
    kind: "action",
    group: "ACTIONS",
    title: "Keyboard shortcuts",
    searchText: searchText("keyboard shortcuts help"),
    action: () => deps.onOpenShortcuts(),
  });

  return commands;
}

/**
 * Filter commands by a case-insensitive substring match over `searchText`
 * (R14.3). One definition of the match, used everywhere.
 *
 * An empty or whitespace-only query returns every command unchanged, so the
 * palette shows the full list before the visitor types.
 *
 * @param {Command[]} commands
 * @param {string} query
 * @returns {Command[]}
 */
export function filterCommands(commands, query) {
  const needle = typeof query === "string" ? query.trim().toLowerCase() : "";
  if (needle === "") return commands;
  return commands.filter((command) => command.searchText.includes(needle));
}
