jest.mock("next/navigation", () => ({
  usePathname: jest.fn(() => "/dashboard"),
}));
jest.mock("@/app/actions/auth", () => ({ logoutAction: jest.fn() }));
jest.mock("@/lib/auth", () => ({
  requireSessionToken: jest.fn(),
  requireUser: jest.fn(),
}));
jest.mock("@/lib/notifications", () => ({
  getUnreadNotificationCountForShell: jest.fn(),
}));

import { render, screen } from "@testing-library/react";

import {
  HeaderUser,
  HeaderUserSkeleton,
  MobileNavSkeleton,
  MobileSessionNav,
  SidebarNavSkeleton,
  SidebarSessionNav,
} from "@/components/layout/session-chrome";
import { requireSessionToken, requireUser } from "@/lib/auth";
import { getUnreadNotificationCountForShell } from "@/lib/notifications";

const mockRequireToken = requireSessionToken as jest.MockedFunction<typeof requireSessionToken>;
const mockRequireUser = requireUser as jest.MockedFunction<typeof requireUser>;
const mockUnread = getUnreadNotificationCountForShell as jest.MockedFunction<
  typeof getUnreadNotificationCountForShell
>;

beforeEach(() => {
  mockRequireToken.mockReset();
  mockRequireUser.mockReset();
  mockUnread.mockReset();
});

describe("session chrome", () => {
  it("renders deterministic skeletons for the session-dependent regions", () => {
    render(
      <>
        <HeaderUserSkeleton />
        <SidebarNavSkeleton />
        <MobileNavSkeleton />
      </>,
    );

    expect(screen.getByTestId("header-user-skeleton")).toBeInTheDocument();
    const sidebarSkeleton = screen.getByTestId("sidebar-nav-skeleton");
    expect(sidebarSkeleton).toBeInTheDocument();
    expect(sidebarSkeleton).toHaveTextContent("Overview");
    expect(sidebarSkeleton).toHaveTextContent("Inventory");
    expect(sidebarSkeleton).toHaveTextContent("Operations");
    expect(screen.getByTestId("mobile-nav-skeleton")).toBeInTheDocument();
  });

  it("renders the signed-in user details and sign out control", async () => {
    mockRequireUser.mockResolvedValue({
      id: 1,
      username: "jdoe",
      fullName: "Jane Doe",
      role: "ADMIN",
    });

    render(await HeaderUser());

    expect(screen.getByText("Jane Doe")).toBeInTheDocument();
    expect(screen.getByText("Administrator · @jdoe")).toBeInTheDocument();
    expect(screen.getByText("JD")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /sign out/i })).toBeInTheDocument();
  });

  it("renders the sidebar navigation with the shared Insights entry and unread count", async () => {
    mockRequireToken.mockResolvedValue("jwt-token");
    mockUnread.mockResolvedValue(3);

    render(await SidebarSessionNav());

    expect(mockUnread).toHaveBeenCalledWith("jwt-token");
    expect(screen.getByRole("link", { name: "Insights" })).toHaveAttribute("href", "/analytics");
    expect(screen.getByLabelText("3 unread notifications")).toBeInTheDocument();
  });

  it("renders the mobile navigation with the shared Insights entry and unread count", async () => {
    mockRequireToken.mockResolvedValue("jwt-token");
    mockUnread.mockResolvedValue(2);

    render(await MobileSessionNav());

    expect(screen.getByRole("link", { name: "Insights" })).toHaveAttribute("href", "/analytics");
    expect(screen.getByLabelText("2 unread notifications")).toBeInTheDocument();
  });
});
