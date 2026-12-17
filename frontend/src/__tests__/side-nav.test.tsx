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

describe("SideNav forecast group", () => {
  it("renders the forecast links under their own group", () => {
    mockPathname.mockReturnValue("/dashboard");

    render(<SideNav />);

    expect(screen.getByText("Forecast")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Analytics" })).toHaveAttribute("href", "/analytics");
    expect(screen.getByRole("link", { name: "Demand forecast" })).toHaveAttribute(
      "href",
      "/forecast",
    );
    expect(screen.getByRole("link", { name: "Import history" })).toHaveAttribute(
      "href",
      "/forecast/import",
    );
    expect(screen.getByRole("link", { name: "Generate demo data" })).toHaveAttribute(
      "href",
      "/forecast/generate",
    );
    expect(currentLinks()).toEqual(["/dashboard"]);
  });

  it("marks only the import item active on /forecast/import", () => {
    mockPathname.mockReturnValue("/forecast/import");

    render(<SideNav />);

    expect(currentLinks()).toEqual(["/forecast/import"]);
  });

  it("marks only the exact forecast item active on /forecast", () => {
    mockPathname.mockReturnValue("/forecast");

    render(<SideNav />);

    expect(currentLinks()).toEqual(["/forecast"]);
  });

  it("marks the analytics item active on /analytics", () => {
    mockPathname.mockReturnValue("/analytics");

    render(<SideNav />);

    expect(currentLinks()).toEqual(["/analytics"]);
  });

  it("keeps prefix matching for other sections such as /stock/123", () => {
    mockPathname.mockReturnValue("/stock/123");

    render(<SideNav />);

    expect(currentLinks()).toEqual(["/stock"]);
  });
});
