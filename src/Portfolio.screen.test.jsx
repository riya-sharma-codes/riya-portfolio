import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen as rtl, fireEvent } from "@testing-library/react";
import { LOAD_FAILED_REASON, Screen } from "./Portfolio";
import { PROJECTS } from "./data/projects";
import { THEMES, ThemeContext } from "./theme/themes";

// A screenshot that 404s is the one evidence failure the data model cannot
// predict, so it has to be reported and replaced at runtime (R1.3, R1.4).
const project = PROJECTS.find((p) => p.id === "aiqa");
const shot = project.screens[0];

function renderScreen() {
  render(
    <ThemeContext.Provider value={THEMES.dark}>
      <Screen screen={shot} project={project} />
    </ThemeContext.Provider>,
  );
  return rtl.getByAltText(shot.alt);
}

afterEach(() => vi.restoreAllMocks());

describe("Screen load failure", () => {
  it("reports the failed source path at warning level", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    fireEvent.error(renderScreen());

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith("[screens] failed:", shot.src);
  });

  it("replaces the broken image with Cover_Art on the same commit", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const img = renderScreen();

    // fireEvent flushes React synchronously, so this is the commit the error
    // produced — no timer or promise had a chance to run in between.
    fireEvent.error(img);

    expect(rtl.queryByAltText(shot.alt)).not.toBeInTheDocument();
    expect(rtl.getByText(LOAD_FAILED_REASON)).toBeInTheDocument();
  });

  it("states a load failure rather than claiming the screens are confidential", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    fireEvent.error(renderScreen());

    expect(rtl.getByText(LOAD_FAILED_REASON)).toBeInTheDocument();
    expect(rtl.queryByText(/confidentiality/i)).not.toBeInTheDocument();
  });

  it("keeps the screenshot mounted when the load succeeds", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    fireEvent.load(renderScreen());

    expect(warn).not.toHaveBeenCalled();
    expect(rtl.getByAltText(shot.alt)).toBeInTheDocument();
  });
});
