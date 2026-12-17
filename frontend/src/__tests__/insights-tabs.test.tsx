import { render, screen } from "@testing-library/react";

import { InsightsTabs } from "@/components/insights/insights-tabs";

describe("InsightsTabs", () => {
  it("marks Inventory health active on the analytics tab", () => {
    render(<InsightsTabs active="analytics" />);

    const analytics = screen.getByRole("link", { name: "Inventory health" });
    const forecast = screen.getByRole("link", { name: "Demand forecast" });
    expect(analytics).toHaveAttribute("href", "/analytics");
    expect(analytics).toHaveAttribute("aria-current", "page");
    expect(forecast).toHaveAttribute("href", "/forecast");
    expect(forecast).not.toHaveAttribute("aria-current");
  });

  it("marks Demand forecast active on the forecast tab", () => {
    render(<InsightsTabs active="forecast" />);

    const analytics = screen.getByRole("link", { name: "Inventory health" });
    const forecast = screen.getByRole("link", { name: "Demand forecast" });
    expect(analytics).not.toHaveAttribute("aria-current");
    expect(forecast).toHaveAttribute("href", "/forecast");
    expect(forecast).toHaveAttribute("aria-current", "page");
  });
});
