import { render, screen } from "@testing-library/react";

import { AnalyticsWindowSelector } from "@/components/analytics/analytics-window-selector";

describe("AnalyticsWindowSelector", () => {
  it("links each window to a shareable analytics URL and marks the active one", () => {
    render(<AnalyticsWindowSelector value={90} />);

    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/analytics?window=30",
      "/analytics?window=90",
      "/analytics?window=365",
    ]);
    expect(screen.getByRole("link", { name: "90 days" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "30 days" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "365 days" })).not.toHaveAttribute("aria-current");
  });
});
