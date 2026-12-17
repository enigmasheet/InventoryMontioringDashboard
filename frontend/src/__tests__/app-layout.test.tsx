jest.mock("@/components/layout/session-chrome", () => ({
  HeaderUser: () => <div data-testid="header-user" />,
  HeaderUserSkeleton: () => <div data-testid="header-user-skeleton" />,
  SidebarSessionNav: () => <div data-testid="sidebar-session-nav" />,
  SidebarNavSkeleton: () => <div data-testid="sidebar-nav-skeleton" />,
  MobileSessionNav: () => <div data-testid="mobile-session-nav" />,
  MobileNavSkeleton: () => <div data-testid="mobile-nav-skeleton" />,
}));

import { render, screen } from "@testing-library/react";

import AppLayout from "@/app/(app)/layout";

describe("AppLayout", () => {
  it("renders the static shell chrome and page children without session reads", () => {
    render(
      <AppLayout>
        <div>page content</div>
      </AppLayout>,
    );

    expect(screen.getByText("page content")).toBeInTheDocument();
    expect(screen.getByText("Inventory operations")).toBeInTheDocument();
    expect(
      screen.getByText("MCS313 · Inventory Monitoring Dashboard"),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /inventory monitor/i })).toHaveLength(2);
    expect(screen.getByTestId("header-user")).toBeInTheDocument();
    expect(screen.getByTestId("sidebar-session-nav")).toBeInTheDocument();
    expect(screen.getByTestId("mobile-session-nav")).toBeInTheDocument();
  });
});
