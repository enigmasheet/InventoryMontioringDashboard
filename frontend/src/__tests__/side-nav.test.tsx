import { render, screen } from "@testing-library/react";

jest.mock("next/navigation", () => ({ usePathname: jest.fn() }));

import { usePathname } from "next/navigation";

import { SideNav } from "@/components/layout/side-nav";

const mockPathname = usePathname as jest.MockedFunction<typeof usePathname>;

function currentLinks(): string[] {
  return screen
    .getAllByRole("link")
    .filter((link) => link.getAttribute("aria-current") === "page")
    .map((link) => link.getAttribute("href") ?? "");
}

describe("SideNav Insights entry", () => {
  it("groups analytics and forecast under a single Insights link", () => {
    mockPathname.mockReturnValue("/dashboard");

    render(<SideNav />);

    expect(screen.getByText("Overview")).toBeInTheDocument();
    expect(screen.queryByText("Forecast")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Insights" })).toHaveAttribute("href", "/analytics");
    expect(screen.queryByRole("link", { name: "Analytics" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Demand forecast" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Import history" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Generate demo data" })).not.toBeInTheDocument();
    expect(currentLinks()).toEqual(["/dashboard"]);
  });

  it.each(["/analytics", "/forecast", "/forecast/import", "/forecast/generate"])(
    "marks Insights active on %s",
    (pathname) => {
      mockPathname.mockReturnValue(pathname);

      render(<SideNav />);

      expect(currentLinks()).toEqual(["/analytics"]);
      expect(screen.getByRole("link", { name: "Insights" })).toHaveAttribute(
        "aria-current",
        "page",
      );
    },
  );

  it("does not mark Insights active on unrelated nested paths", () => {
    mockPathname.mockReturnValue("/analytics-archive");

    render(<SideNav />);

    expect(currentLinks()).toEqual([]);
  });

  it("keeps prefix matching for other sections such as /stock/123", () => {
    mockPathname.mockReturnValue("/stock/123");

    render(<SideNav />);

    expect(currentLinks()).toEqual(["/stock"]);
  });
});
