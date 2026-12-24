import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
  resetDemoDataAction,
  type DemoResetState,
} from "@/app/actions/demo-data";
import { DemoResetPanel } from "@/components/forecast/demo-reset-panel";
import type { DemandImportSummary, ResetSummaryResponse } from "@/lib/api-types";

jest.mock("@/app/actions/demo-data", () => ({
  generateAndImportDemandCsvAction: jest.fn(),
  resetDemoDataAction: jest.fn(),
}));

const mockedReset = resetDemoDataAction as jest.MockedFunction<typeof resetDemoDataAction>;

const IMPORT_SUMMARY: DemandImportSummary = {
  productsImported: 14,
  productsCreated: 14,
  categoriesCreated: 5,
  suppliersCreated: 10,
  monthlyObservations: 840,
  periodStart: "2022-01-01",
  periodEnd: "2026-12-01",
  products: [],
  stockSkusSeeded: 14,
  stockMovementsCreated: 1362,
  lowStockProducts: 2,
  outOfStockProducts: 1,
};

const RESET_SUMMARY: ResetSummaryResponse = {
  demandHistoryDeleted: 840,
  notificationsDeleted: 2,
  reportJobsDeleted: 1,
  stockMovementsDeleted: 5,
  productsDeleted: 14,
  suppliersDeleted: 10,
  categoriesDeleted: 5,
  usersPreserved: 1,
};

beforeEach(() => {
  mockedReset.mockReset();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("DemoResetPanel", () => {
  it("keeps reset disabled until the confirmation checkbox is checked, then submits both options", async () => {
    const user = userEvent.setup();
    mockedReset.mockResolvedValue({
      status: "success",
      message:
        "Reset complete: deleted 14 products, 5 categories, 10 suppliers, 5 stock movements, 2 notifications, 1 report job and 840 monthly demand observations. 1 user account preserved. Loaded the sample CSV: 14 SKUs with 840 monthly observations.",
      summary: RESET_SUMMARY,
      importSummary: IMPORT_SUMMARY,
      completedAt: 3,
    });
    render(<DemoResetPanel canReset />);

    const resetButton = screen.getByRole("button", { name: /reset data/i });
    expect(resetButton).toBeDisabled();

    await user.click(
      screen.getByLabelText(/I understand all products, stock movements, notifications, reports and demand history will be deleted/i),
    );
    expect(resetButton).toBeEnabled();

    await user.click(screen.getByLabelText(/Load the 14-SKU sample after reset/i));
    await user.click(resetButton);

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("Workspace reset");
    expect(status).toHaveTextContent("Loaded the sample CSV: 14 SKUs with 840 monthly observations.");
    expect(mockedReset).toHaveBeenCalledTimes(1);
    const [, formData] = mockedReset.mock.calls[0];
    expect(formData.get("confirmReset")).toBe("on");
    expect(formData.get("loadSample")).toBe("on");
  });

  it("submits only the confirmation when the sample reload is left unchecked", async () => {
    const user = userEvent.setup();
    mockedReset.mockResolvedValue({
      status: "success",
      message: "Reset complete: deleted 14 products. The workspace is back to its initial state.",
      summary: RESET_SUMMARY,
      completedAt: 4,
    });
    render(<DemoResetPanel canReset />);

    await user.click(screen.getByLabelText(/I understand all products/i));
    await user.click(screen.getByRole("button", { name: /reset data/i }));

    expect(await screen.findByRole("status")).toHaveTextContent("The workspace is back to its initial state.");
    const [, formData] = mockedReset.mock.calls[0];
    expect(formData.get("confirmReset")).toBe("on");
    expect(formData.get("loadSample")).toBeNull();
  });

  it("shows a partial warning when reset succeeded but the sample did not load", async () => {
    const user = userEvent.setup();
    mockedReset.mockResolvedValue({
      status: "partial",
      message:
        "Reset complete: deleted 14 products. However, loading the sample CSV failed because the inventory API became unavailable. The workspace is empty; try again or upload a CSV manually.",
      summary: RESET_SUMMARY,
      completedAt: 5,
    });
    render(<DemoResetPanel canReset />);

    await user.click(screen.getByLabelText(/I understand all products/i));
    await user.click(screen.getByRole("button", { name: /reset data/i }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Data reset, sample not loaded");
    expect(alert).toHaveTextContent("the inventory API became unavailable");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows reset failures such as an in-progress report job", async () => {
    const user = userEvent.setup();
    mockedReset.mockResolvedValue({
      status: "error",
      message: "Report generation is in progress. Wait for active reports to finish and try again.",
    });
    render(<DemoResetPanel canReset />);

    await user.click(screen.getByLabelText(/I understand all products/i));
    await user.click(screen.getByRole("button", { name: /reset data/i }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Reset failed");
    expect(alert).toHaveTextContent(
      "Report generation is in progress. Wait for active reports to finish and try again.",
    );
  });

  it("disables reset controls while the reset is pending", async () => {
    const user = userEvent.setup();
    let resolveAction: (state: DemoResetState) => void = () => {};
    mockedReset.mockReturnValue(
      new Promise<DemoResetState>((resolve) => {
        resolveAction = resolve;
      }),
    );
    render(<DemoResetPanel canReset />);

    const confirm = screen.getByLabelText(/I understand all products/i);
    await user.click(confirm);
    await user.click(screen.getByRole("button", { name: /reset data/i }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /resetting/i })).toBeDisabled();
    });
    expect(confirm).toBeDisabled();
    expect(screen.getByLabelText(/Load the 14-SKU sample after reset/i)).toBeDisabled();

    resolveAction({
      status: "success",
      message: "Reset complete: deleted 14 products.",
      summary: RESET_SUMMARY,
      completedAt: 6,
    });

    expect(await screen.findByRole("status")).toHaveTextContent("Workspace reset");
    await waitFor(() => {
      expect(confirm).not.toBeChecked();
      expect(screen.getByLabelText(/Load the 14-SKU sample after reset/i)).not.toBeChecked();
      expect(screen.getByRole("button", { name: /reset data/i })).toBeDisabled();
    });
    expect(confirm).toBeEnabled();
  });

  it("requires confirmation again after a failed reset attempt", async () => {
    const user = userEvent.setup();
    mockedReset.mockResolvedValue({
      status: "error",
      message: "Report generation is in progress. Wait for active reports to finish and try again.",
    });
    render(<DemoResetPanel canReset />);

    const confirm = screen.getByLabelText(/I understand all products/i);
    await user.click(confirm);
    await user.click(screen.getByRole("button", { name: /reset data/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Reset failed");
    await waitFor(() => {
      expect(confirm).not.toBeChecked();
      expect(screen.getByRole("button", { name: /reset data/i })).toBeDisabled();
    });
  });

  it("hides the reset form from non-admin users", () => {
    render(<DemoResetPanel canReset={false} />);

    expect(screen.queryByRole("button", { name: /reset data/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/I understand all products/i)).not.toBeInTheDocument();
    expect(
      screen.getByText("Only administrators can reset the workspace to its initial state."),
    ).toBeInTheDocument();
  });
});
