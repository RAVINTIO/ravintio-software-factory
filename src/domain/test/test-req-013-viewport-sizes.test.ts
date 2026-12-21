// REGRESSION-CANDIDATE: covers the fixed pixel size of each catalogue viewport, tagged for human review
import { describe, expect, it } from "vitest";
import { VIEWPORTS, VIEWPORT_SIZES } from "@ravintio/domain";

describe("req-013 browser-journey: viewport sizes", () => {
  it("req-013 maps mobile, tablet and desktop to their pixel sizes", () => {
    expect(VIEWPORT_SIZES).toEqual({
      mobile: { width: 390, height: 844 },
      tablet: { width: 820, height: 1180 },
      desktop: { width: 1440, height: 900 },
    });
  });

  it("req-013 holds a size for every viewport and is frozen", () => {
    for (const viewport of VIEWPORTS) {
      expect(VIEWPORT_SIZES[viewport]).toBeDefined();
    }
    expect(Object.isFrozen(VIEWPORT_SIZES)).toBe(true);
  });
});
