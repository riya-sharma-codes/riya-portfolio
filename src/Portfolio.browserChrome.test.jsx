import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { BrowserChrome, LOCK_TEST_ID } from "./Portfolio";
import { PROJECTS } from "./data/projects";
import { THEMES, ThemeContext } from "./theme/themes";

// Device_Chrome is the frame's honesty surface: it may only show an address
// when the record declares the deployment publicly reachable, and the lock has
// to track that same flag rather than the presence of a URL string
// (R3.1, R3.2, R3.3).
const PUBLIC = { isPublic: true, label: "Public site", url: "https://riyasharma.dev" };
const INTERNAL = PROJECTS.find((p) => p.id === "ocr-vision").deployment;

/** @param {import("./data/projects").Deployment} deployment */
function renderChrome(deployment, mode = "dark") {
  const { container } = render(
    <ThemeContext.Provider value={THEMES[mode]}>
      <BrowserChrome deployment={deployment} />
    </ThemeContext.Provider>,
  );
  return container;
}

describe("BrowserChrome", () => {
  it("shows the URL with the lock for a public deployment", () => {
    renderChrome(PUBLIC);
    expect(screen.getByText(PUBLIC.url)).toBeInTheDocument();
    expect(screen.getByTestId(LOCK_TEST_ID)).toBeInTheDocument();
  });

  it("shows the label with no lock for an unreachable deployment", () => {
    renderChrome(INTERNAL);
    expect(screen.getByText(INTERNAL.label)).toBeInTheDocument();
    expect(screen.queryByTestId(LOCK_TEST_ID)).not.toBeInTheDocument();
  });

  it("never presents the internal label as an address", () => {
    renderChrome(INTERNAL);
    expect(screen.queryByText(/https?:\/\//)).not.toBeInTheDocument();
  });

  it("keeps the lock out of the accessibility tree", () => {
    renderChrome(PUBLIC);
    expect(screen.getByTestId(LOCK_TEST_ID)).toHaveAttribute("aria-hidden", "true");
  });

  it.each(["dark", "light"])("draws the window control dots from the %s token set", (mode) => {
    const container = renderChrome(PUBLIC, mode);
    const t = THEMES[mode];
    const dots = [...container.querySelectorAll("span.rounded-full")];
    expect(dots.map((dot) => dot.style.backgroundColor)).toEqual(
      [t.chromeDotClose, t.chromeDotMinimise, t.chromeDotZoom].map(hexToRgb),
    );
  });
});

/** jsdom serialises a hex `style` value back as `rgb(r, g, b)`. */
function hexToRgb(hex) {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}
