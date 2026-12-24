import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
  generateAndImportDemandCsvAction,
  type GenerateDemandCsvState,
} from "@/app/actions/demo-data";
import { DemandCsvGeneratorPanel } from "@/components/forecast/demand-csv-generator-panel";
import type { DemandImportSummary } from "@/lib/api-types";

jest.mock("@/app/actions/demo-data", () => ({
  generateAndImportDemandCsvAction: jest.fn(),
  resetDemoDataAction: jest.fn(),
}));

const mockedGenerate = generateAndImportDemandCsvAction as jest.MockedFunction<
  typeof generateAndImportDemandCsvAction
>;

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
  createObjectURL.mockClear();
  revokeObjectURL.mockClear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("DemandCsvGeneratorPanel", () => {
  it("shows the deterministic preview and updates it when options change", async () => {
    const user = userEvent.setup();
    render(<DemandCsvGeneratorPanel />);

    expect(
      screen.getByText(
        "14 SKUs · 5 categories · 10 suppliers · 840 rows · Jan 2022 to Dec 2026 → demand-history-2026-12.csv · stock: 14 SKUs, 1362 movements, closes at 4,702 units",
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Months")).toHaveValue("60");
    expect(screen.getByLabelText("End month")).toHaveValue("2026-12");
    expect(screen.getByLabelText("Seed")).toHaveValue(313);

    await user.selectOptions(screen.getByLabelText("Months"), "12");
    expect(
      screen.getByText(
        "14 SKUs · 5 categories · 10 suppliers · 168 rows · Jan 2026 to Dec 2026 → demand-history-2026-12.csv · stock: 14 SKUs, 261 movements, closes at 5,161 units",
      ),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("End month"), { target: { value: "2026-06" } });
    expect(
      screen.getByText(
        "14 SKUs · 5 categories · 10 suppliers · 168 rows · Jul 2025 to Jun 2026 → demand-history-2026-06.csv · stock: 14 SKUs, 260 movements, closes at 4,899 units",
      ),
    ).toBeInTheDocument();
  });

  it("blocks generation and shows the validation problem when the seed is invalid", () => {
    render(<DemandCsvGeneratorPanel />);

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
    render(<DemandCsvGeneratorPanel />);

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
        "Generated and imported 168 monthly demand observations for 14 SKUs (2026-01 to 2026-12). Existing history for those SKUs was replaced.",
      summary: {
        ...IMPORT_SUMMARY,
        monthlyObservations: 168,
        periodStart: "2026-01-01",
        stockMovementsCreated: 261,
      },
      completedAt: 1,
    });
    render(<DemandCsvGeneratorPanel />);

    await user.selectOptions(screen.getByLabelText("Months"), "12");
    await user.click(screen.getByRole("button", { name: /generate & import/i }));

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent(
      "Generated and imported 168 monthly demand observations for 14 SKUs",
    );
    expect(status).toHaveTextContent(
      "14 SKUs, 168 monthly observations (2026-01-01 to 2026-12-01). Products created: 14, categories created: 5, suppliers created: 10.",
    );
    expect(status).toHaveTextContent(
      "Stock ledger seeded for 14 SKUs with 261 movements: 2 low stock (1 out of stock).",
    );
    expect(screen.getByRole("link", { name: "View inventory health" })).toHaveAttribute(
      "href",
      "/analytics",
    );
    expect(screen.getByRole("link", { name: "Open demand forecast" })).toHaveAttribute(
      "href",
      "/forecast",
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
    render(<DemandCsvGeneratorPanel />);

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
      message: "Generated and imported 840 monthly demand observations for 14 SKUs.",
      summary: IMPORT_SUMMARY,
      completedAt: 2,
    });

    expect(await screen.findByRole("status")).toHaveTextContent("Generated and imported 840");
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
    render(<DemandCsvGeneratorPanel />);

    await user.click(screen.getByRole("button", { name: /generate & import/i }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not import the generated CSV");
    expect(alert).toHaveTextContent(
      "The generated CSV was rejected. Check the generator options and try again.",
    );
    expect(alert).toHaveTextContent("line 3");
    expect(alert).toHaveTextContent("demand_qty must be a whole number");
  });
});
