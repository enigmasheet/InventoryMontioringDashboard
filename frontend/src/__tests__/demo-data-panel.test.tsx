import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
  generateAndImportDemandCsvAction,
  resetDemoDataAction,
  type DemoResetState,
  type GenerateDemandCsvState,
} from "@/app/actions/demo-data";
import { DemoDataPanel } from "@/components/forecast/demo-data-panel";
import type { DemandImportSummary, ResetSummaryResponse } from "@/lib/api-types";

jest.mock("@/app/actions/demo-data", () => ({
  generateAndImportDemandCsvAction: jest.fn(),
  resetDemoDataAction: jest.fn(),
}));

const mockedGenerate = generateAndImportDemandCsvAction as jest.MockedFunction<
  typeof generateAndImportDemandCsvAction
>;
const mockedReset = resetDemoDataAction as jest.MockedFunction<typeof resetDemoDataAction>;

const IMPORT_SUMMARY: DemandImportSummary = {
  productsImported: 9,
  productsCreated: 9,
  categoriesCreated: 3,
  suppliersCreated: 7,
  monthlyObservations: 540,
  periodStart: "2022-01-01",
  periodEnd: "2026-12-01",
  products: [],
};

const RESET_SUMMARY: ResetSummaryResponse = {
  demandHistoryDeleted: 540,
  notificationsDeleted: 2,
  reportJobsDeleted: 1,
  stockMovementsDeleted: 5,
  productsDeleted: 9,
  suppliersDeleted: 7,
  categoriesDeleted: 3,
  usersPreserved: 1,
};

const createObjectURL = jest.fn((blob: Blob) => {
  expect(blob).toBeInstanceOf(Blob);
  return "blob:mock-download";
});
const revokeObjectURL = jest.fn();

beforeAll(() => {
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    writable: true,
    value: createObjectURL,
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    writable: true,
    value: revokeObjectURL,
  });
});

beforeEach(() => {
  mockedGenerate.mockReset();
  mockedReset.mockReset();
  createObjectURL.mockClear();
  revokeObjectURL.mockClear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("DemoDataPanel", () => {
  it("shows the deterministic preview and updates it when options change", async () => {
    const user = userEvent.setup();
    render(<DemoDataPanel canReset />);

    expect(
      screen.getByText(
        "9 SKUs · 3 categories · 7 suppliers · 540 rows · Jan 2022 to Dec 2026 → demand-history-2026-12.csv",
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Months")).toHaveValue("60");
    expect(screen.getByLabelText("End month")).toHaveValue("2026-12");
    expect(screen.getByLabelText("Seed")).toHaveValue(313);

    await user.selectOptions(screen.getByLabelText("Months"), "12");
    expect(
      screen.getByText(
        "9 SKUs · 3 categories · 7 suppliers · 108 rows · Jan 2026 to Dec 2026 → demand-history-2026-12.csv",
      ),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("End month"), { target: { value: "2026-06" } });
    expect(
      screen.getByText(
        "9 SKUs · 3 categories · 7 suppliers · 108 rows · Jul 2025 to Jun 2026 → demand-history-2026-06.csv",
      ),
    ).toBeInTheDocument();
  });

  it("blocks generation and shows the validation problem when the seed is invalid", () => {
    render(<DemoDataPanel canReset />);

    fireEvent.change(screen.getByLabelText("Seed"), { target: { value: "0" } });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Seed must be a whole number between 1 and 999999.",
    );
    expect(screen.getByRole("button", { name: /download csv/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /generate & import/i })).toBeDisabled();
    expect(screen.getByLabelText("End month")).toHaveAttribute("aria-invalid", "true");
  });

  it("downloads the generated CSV locally without calling a server action", async () => {
    const user = userEvent.setup();
    const clickSpy = jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    render(<DemoDataPanel canReset />);

    await user.click(screen.getByRole("button", { name: /download csv/i }));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const blob = createObjectURL.mock.calls[0][0];
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe("text/csv;charset=utf-8");
    expect(clickSpy).toHaveBeenCalledTimes(1);
    const anchor = clickSpy.mock.instances[0] as unknown as HTMLAnchorElement;
    expect(anchor.download).toBe("demand-history-2026-12.csv");
    expect(anchor.getAttribute("href")).toBe("blob:mock-download");
    expect(screen.getByRole("status")).toHaveTextContent("Downloaded demand-history-2026-12.csv");
    expect(mockedGenerate).not.toHaveBeenCalled();
    await waitFor(
      () => expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock-download"),
      { timeout: 2000 },
    );
  });

  it("submits the selected options to generate and import the CSV", async () => {
    const user = userEvent.setup();
    mockedGenerate.mockResolvedValue({
      status: "success",
      message:
        "Generated and imported 108 monthly demand observations for 9 SKUs (2026-01 to 2026-12). Existing history for those SKUs was replaced.",
      summary: { ...IMPORT_SUMMARY, monthlyObservations: 108, periodStart: "2026-01-01" },
      completedAt: 1,
    });
    render(<DemoDataPanel canReset />);

    await user.selectOptions(screen.getByLabelText("Months"), "12");
    await user.click(screen.getByRole("button", { name: /generate & import/i }));

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent(
      "Generated and imported 108 monthly demand observations for 9 SKUs",
    );
    expect(status).toHaveTextContent(
      "9 SKUs, 108 monthly observations (2026-01-01 to 2026-12-01). Products created: 9, categories created: 3, suppliers created: 7.",
    );
    expect(mockedGenerate).toHaveBeenCalledTimes(1);
    const [, formData] = mockedGenerate.mock.calls[0];
    expect(formData.get("months")).toBe("12");
    expect(formData.get("endMonth")).toBe("2026-12");
    expect(formData.get("seed")).toBe("313");
  });

  it("disables generator controls while the import is pending and then recovers", async () => {
    const user = userEvent.setup();
    let resolveAction: (state: GenerateDemandCsvState) => void = () => {};
    mockedGenerate.mockReturnValue(
      new Promise<GenerateDemandCsvState>((resolve) => {
        resolveAction = resolve;
      }),
    );
    render(<DemoDataPanel canReset />);

    await user.click(screen.getByRole("button", { name: /generate & import/i }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /generating/i })).toBeDisabled();
    });
    expect(screen.getByRole("button", { name: /download csv/i })).toBeDisabled();
    expect(screen.getByLabelText("Months")).toBeDisabled();
    expect(screen.getByLabelText("End month")).toBeDisabled();
    expect(screen.getByLabelText("Seed")).toBeDisabled();

    resolveAction({
      status: "success",
      message: "Generated and imported 540 monthly demand observations for 9 SKUs.",
      summary: IMPORT_SUMMARY,
      completedAt: 2,
    });

    expect(await screen.findByRole("status")).toHaveTextContent("Generated and imported 540");
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /generate & import/i })).toBeEnabled();
    });
    expect(screen.getByRole("button", { name: /download csv/i })).toBeEnabled();
    expect(screen.getByLabelText("Seed")).toBeEnabled();
  });

  it("renders generate/import failures with any field errors", async () => {
    const user = userEvent.setup();
    mockedGenerate.mockResolvedValue({
      status: "error",
      message: "The generated CSV was rejected. Check the generator options and try again.",
      errors: { "line 3": "demand_qty must be a whole number" },
    });
    render(<DemoDataPanel canReset />);

    await user.click(screen.getByRole("button", { name: /generate & import/i }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not import the generated CSV");
    expect(alert).toHaveTextContent(
      "The generated CSV was rejected. Check the generator options and try again.",
    );
    expect(alert).toHaveTextContent("line 3");
    expect(alert).toHaveTextContent("demand_qty must be a whole number");
  });

  it("keeps reset disabled until the confirmation checkbox is checked, then submits both options", async () => {
    const user = userEvent.setup();
    mockedReset.mockResolvedValue({
      status: "success",
      message:
        "Reset complete: deleted 9 products, 3 categories, 7 suppliers, 5 stock movements, 2 notifications, 1 report job and 540 monthly demand observations. 1 user account preserved. Loaded the sample CSV: 9 SKUs with 540 monthly observations.",
      summary: RESET_SUMMARY,
      importSummary: IMPORT_SUMMARY,
      completedAt: 3,
    });
    render(<DemoDataPanel canReset />);

    const resetButton = screen.getByRole("button", { name: /reset data/i });
    expect(resetButton).toBeDisabled();

    await user.click(
      screen.getByLabelText(/I understand all products, stock movements, notifications, reports and demand history will be deleted/i),
    );
    expect(resetButton).toBeEnabled();

    await user.click(screen.getByLabelText(/Load the 9-SKU sample after reset/i));
    await user.click(resetButton);

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("Workspace reset");
    expect(status).toHaveTextContent("Loaded the sample CSV: 9 SKUs with 540 monthly observations.");
    expect(mockedReset).toHaveBeenCalledTimes(1);
    const [, formData] = mockedReset.mock.calls[0];
    expect(formData.get("confirmReset")).toBe("on");
    expect(formData.get("loadSample")).toBe("on");
  });

  it("submits only the confirmation when the sample reload is left unchecked", async () => {
    const user = userEvent.setup();
    mockedReset.mockResolvedValue({
      status: "success",
      message: "Reset complete: deleted 9 products. The workspace is back to its initial state.",
      summary: RESET_SUMMARY,
      completedAt: 4,
    });
    render(<DemoDataPanel canReset />);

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
        "Reset complete: deleted 9 products. However, loading the sample CSV failed because the inventory API became unavailable. The workspace is empty; try again or upload a CSV manually.",
      summary: RESET_SUMMARY,
      completedAt: 5,
    });
    render(<DemoDataPanel canReset />);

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
    render(<DemoDataPanel canReset />);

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
    render(<DemoDataPanel canReset />);

    const confirm = screen.getByLabelText(/I understand all products/i);
    await user.click(confirm);
    await user.click(screen.getByRole("button", { name: /reset data/i }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /resetting/i })).toBeDisabled();
    });
    expect(confirm).toBeDisabled();
    expect(screen.getByLabelText(/Load the 9-SKU sample after reset/i)).toBeDisabled();

    resolveAction({
      status: "success",
      message: "Reset complete: deleted 9 products.",
      summary: RESET_SUMMARY,
      completedAt: 6,
    });

    expect(await screen.findByRole("status")).toHaveTextContent("Workspace reset");
    await waitFor(() => {
      expect(confirm).not.toBeChecked();
      expect(screen.getByLabelText(/Load the 9-SKU sample after reset/i)).not.toBeChecked();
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
    render(<DemoDataPanel canReset />);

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
    render(<DemoDataPanel canReset={false} />);

    expect(screen.queryByRole("button", { name: /reset data/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/I understand all products/i)).not.toBeInTheDocument();
    expect(
      screen.getByText("Only administrators can reset the workspace to its initial state."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /generate & import/i })).toBeEnabled();
  });
});
