jest.mock("next/navigation", () => ({
  redirect: jest.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));
jest.mock("@/lib/auth", () => ({
  requireUser: jest.fn(),
  requireSessionToken: jest.fn(),
}));
jest.mock("@/lib/notifications", () => ({
  listNotifications: jest.fn(),
  getUnreadNotificationCount: jest.fn(),
  getMonitorStatusSafe: jest.fn(),
}));
jest.mock("@/components/notifications/mark-read-button", () => ({
  MarkReadButton: () => <button type="button">Mark read</button>,
}));
jest.mock("@/components/notifications/mark-all-read-button", () => ({
  MarkAllReadButton: () => <button type="button">Mark all read</button>,
}));

import { render, screen } from "@testing-library/react";
import { redirect } from "next/navigation";

import NotificationsPage from "@/app/(app)/notifications/page";
import { ApiError } from "@/lib/api";
import type {
  AuthUser,
  MonitorStatusResponse,
  NotificationItem,
  PageResponse,
} from "@/lib/api-types";
import { requireSessionToken, requireUser } from "@/lib/auth";
import {
  getMonitorStatusSafe,
  getUnreadNotificationCount,
  listNotifications,
} from "@/lib/notifications";

const mockList = listNotifications as jest.MockedFunction<typeof listNotifications>;
const mockUnread = getUnreadNotificationCount as jest.MockedFunction<
  typeof getUnreadNotificationCount
>;
const mockMonitor = getMonitorStatusSafe as jest.MockedFunction<typeof getMonitorStatusSafe>;
const mockUser = requireUser as jest.MockedFunction<typeof requireUser>;
const mockToken = requireSessionToken as jest.MockedFunction<typeof requireSessionToken>;
const mockRedirect = redirect as jest.MockedFunction<typeof redirect>;

const STAFF_USER: AuthUser = {
  id: 2,
  username: "staff",
  fullName: "Sam Staff",
  role: "STAFF",
};

const ADMIN_USER: AuthUser = {
  id: 1,
  username: "admin",
  fullName: "Ada Admin",
  role: "ADMIN",
};

const RESOLVED_NOTIFICATION: NotificationItem = {
  id: 5,
  productId: 2,
  productSku: "SNK-002",
  productName: "Chips 100 g",
  type: "LOW_STOCK",
  severity: "LOW_STOCK",
  status: "RESOLVED",
  message: "Chips 100 g is low on stock: 4 left (minimum 10).",
  quantity: 4,
  threshold: 10,
  createdAt: "2026-12-16T09:00:00Z",
  readAt: "2026-12-16T09:30:00Z",
  resolvedAt: "2026-12-16T10:00:00Z",
};

const PAGE: PageResponse<NotificationItem> = {
  content: [RESOLVED_NOTIFICATION],
  page: 0,
  size: 10,
  totalElements: 1,
  totalPages: 1,
  first: true,
  last: true,
};

const MONITOR_STATUS: MonitorStatusResponse = {
  enabled: true,
  intervalMs: 60000,
  initialDelayMs: 15000,
  totalRuns: 3,
  lastRun: {
    runNumber: 3,
    startedAt: "2026-12-16T10:00:00Z",
    finishedAt: "2026-12-16T10:00:00.042Z",
    durationMs: 42,
    evaluated: 5,
    created: 1,
    resolved: 2,
    skipped: 2,
    outcome: "SUCCESS",
  },
};

beforeEach(() => {
  mockList.mockReset();
  mockUnread.mockReset();
  mockMonitor.mockReset();
  mockUser.mockReset();
  mockToken.mockReset();
  mockToken.mockResolvedValue("jwt-token");
  mockRedirect.mockReset();
  mockRedirect.mockImplementation(((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }) as never);
  mockList.mockResolvedValue(PAGE);
  mockUnread.mockResolvedValue(0);
  mockMonitor.mockResolvedValue(MONITOR_STATUS);
});

describe("NotificationsPage lifecycle UI", () => {
  it("filters for resolved alerts and shows resolved state and timestamp", async () => {
    mockUser.mockResolvedValue(STAFF_USER);

    render(
      await NotificationsPage({
        params: Promise.resolve({}),
        searchParams: Promise.resolve({ status: "RESOLVED" }),
      }),
    );

    expect(mockList).toHaveBeenCalledWith(
      { status: "RESOLVED", page: 0, size: 10 },
      "jwt-token",
    );
    expect(screen.getByRole("link", { name: "Resolved" })).toHaveAttribute(
      "href",
      "/notifications?status=RESOLVED",
    );
    expect(screen.getByRole("link", { name: "Resolved" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getAllByText("Resolved").length).toBeGreaterThan(0);
    expect(screen.getByText(/Resolved 16 Dec 2026, 10:00 UTC/)).toBeInTheDocument();
    expect(screen.getByText(/Alerts resolved after stock recovered/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mark read" })).not.toBeInTheDocument();
    expect(mockMonitor).not.toHaveBeenCalled();
    expect(screen.queryByText("Stock monitor")).not.toBeInTheDocument();
  });

  it("renders the latest monitor run only for administrators", async () => {
    mockUser.mockResolvedValue(ADMIN_USER);

    render(
      await NotificationsPage({
        params: Promise.resolve({}),
        searchParams: Promise.resolve({}),
      }),
    );

    expect(mockMonitor).toHaveBeenCalledWith("jwt-token");
    expect(screen.getByText("Stock monitor")).toBeInTheDocument();
    expect(screen.getByText("Admin")).toBeInTheDocument();
    expect(screen.getByText("Run #3 succeeded")).toBeInTheDocument();
    expect(screen.getByText("Success")).toBeInTheDocument();
    expect(screen.getByText("60.0 s")).toBeInTheDocument();
    expect(screen.getByText("15.0 s")).toBeInTheDocument();
    expect(screen.getByText("Enabled")).toBeInTheDocument();
  });

  it("keeps the alert feed usable when monitor status is unavailable", async () => {
    mockUser.mockResolvedValue(ADMIN_USER);
    mockMonitor.mockResolvedValue(null);

    render(
      await NotificationsPage({
        params: Promise.resolve({}),
        searchParams: Promise.resolve({}),
      }),
    );

    expect(
      screen.getByText(
        "Stock monitor status is temporarily unavailable. The alert feed above is unaffected.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Chips 100 g is low on stock: 4 left (minimum 10).")).toBeInTheDocument();
  });

  it("renders an empty resolved state when no resolved alerts exist", async () => {
    mockUser.mockResolvedValue(STAFF_USER);
    mockList.mockResolvedValue({
      content: [],
      page: 0,
      size: 10,
      totalElements: 0,
      totalPages: 0,
      first: true,
      last: true,
    });

    render(
      await NotificationsPage({
        params: Promise.resolve({}),
        searchParams: Promise.resolve({ status: "RESOLVED" }),
      }),
    );

    expect(screen.getByText("No resolved notifications")).toBeInTheDocument();
    expect(screen.queryByText(/Resolved 16 Dec 2026/)).not.toBeInTheDocument();
  });

  it("redirects to login when the notification API rejects the token", async () => {
    mockUser.mockResolvedValue(STAFF_USER);
    mockList.mockRejectedValue(new ApiError(401, "Unauthorized"));

    await expect(
      NotificationsPage({ params: Promise.resolve({}), searchParams: Promise.resolve({}) }),
    ).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(mockRedirect).toHaveBeenCalledWith("/login");
  });
});
