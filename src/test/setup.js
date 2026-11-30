import { afterEach, expect } from "vitest";
import { cleanup } from "@testing-library/react";
import * as matchers from "@testing-library/jest-dom/matchers";

// Registered explicitly rather than via the `/vitest` entry point: Vitest runs
// without `globals`, so jest-dom cannot find a global `expect` to extend itself.
expect.extend(matchers);

// Testing Library only auto-cleans when Vitest globals are enabled.
afterEach(cleanup);
