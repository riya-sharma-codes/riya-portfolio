import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import fc from "fast-check";

// Guards the runner configuration itself: every later test file assumes a jsdom
// document, React rendering through Testing Library, jest-dom matchers and
// fast-check are all wired up. A failure here points at the setup, not a feature.
describe("test runner setup", () => {
  it("provides a jsdom document", () => {
    expect(document.body).toBeTruthy();
  });

  it("renders React components with jest-dom matchers available", () => {
    render(<h1>Riya Sharma</h1>);
    expect(screen.getByRole("heading", { name: "Riya Sharma" })).toBeVisible();
  });

  it("runs fast-check properties", () => {
    fc.assert(
      fc.property(fc.integer(), (n) => Math.abs(n) >= 0),
      { numRuns: 100 },
    );
  });
});
