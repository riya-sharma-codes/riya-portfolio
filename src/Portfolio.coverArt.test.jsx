import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { CoverArt } from "./Portfolio";
import { PROJECTS, WITHHELD_REASON, resolveImagery } from "./data/projects";
import { THEMES, ThemeContext } from "./theme/themes";

// Cover_Art is the portfolio's honesty surface: when there is no screenshot it
// has to say why, in the colours of the active theme rather than a permanently
// dark panel (R1.2, R2.1-R2.3).
const withheld = PROJECTS.find((p) => p.id === "ocr-vision");

/** @param {"dark"|"light"} mode */
function renderCover(mode, props = {}) {
  const { container } = render(
    <ThemeContext.Provider value={THEMES[mode]}>
      <CoverArt project={withheld} {...props} />
    </ThemeContext.Provider>,
  );
  return container.firstChild;
}

describe("CoverArt", () => {
  it("states the withheld reason from the record", () => {
    const { reason } = resolveImagery(withheld);
    renderCover("dark", { reason });
    expect(screen.getByText(reason)).toBeInTheDocument();
  });

  it("falls back to the shared reason rather than rendering a blank label", () => {
    renderCover("dark", { reason: "   " });
    expect(screen.getByText(WITHHELD_REASON)).toBeInTheDocument();
  });

  it.each(["dark", "light"])("draws its surface from the %s token set", (mode) => {
    const root = renderCover(mode);
    expect(root).toHaveStyle({ backgroundColor: THEMES[mode].coverBgHex });
  });

  it("transitions colour over the shared 500 ms theme duration", () => {
    const root = renderCover("light");
    expect(root.className).toContain("duration-500");
    expect(root.className).toContain("transition-colors");
  });
});
