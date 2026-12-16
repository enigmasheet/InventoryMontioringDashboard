import { render, screen } from "@testing-library/react";

import { ForecastGranularitySelector } from "@/components/forecast/forecast-granularity-selector";

describe("ForecastGranularitySelector", () => {
  it("links each granularity to a shareable forecast URL and marks the active one", () => {
    render(<ForecastGranularitySelector value="QUARTERLY" />);

    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/forecast?granularity=WEEKLY",
      "/forecast?granularity=MONTHLY",
      "/forecast?granularity=QUARTERLY",
      "/forecast?granularity=YEARLY",
    ]);
    expect(screen.getByRole("link", { name: "Quarterly" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Weekly" })).not.toHaveAttribute("aria-current");
  });
});
