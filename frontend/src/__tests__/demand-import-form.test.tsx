import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { importDemandCsvAction, type DemandImportState } from "@/app/actions/forecast";
import { DemandImportForm } from "@/components/forecast/demand-import-form";

jest.mock("@/app/actions/forecast", () => ({
  importDemandCsvAction: jest.fn(),
}));

const mockedAction = importDemandCsvAction as jest.MockedFunction<typeof importDemandCsvAction>;

const SUMMARY_PAYLOAD = {
  productsImported: 1,
  productsCreated: 1,
  categoriesCreated: 1,
  suppliersCreated: 1,
  monthlyObservations: 12,
  periodStart: "2023-01-01",
  periodEnd: "2023-12-01",
  products: [
    {
      sku: "BEV-001",
      name: "Sparkling Cola 330ml",
      category: "Beverages",
      supplier: "Acme Beverages",
      created: true,
      historyMonths: 12,
      totalDemand: 1560,
      periodStart: "2023-01-01",
      periodEnd: "2023-12-01",
    },
  ],
  stockSkusSeeded: 1,
  stockMovementsCreated: 24,
  lowStockProducts: 1,
  outOfStockProducts: 0,
};

function csvFile(name = "demand-history.csv"): File {
  return new File(["sku,date,demand_qty\n"], name, { type: "text/csv" });
}

describe("DemandImportForm", () => {
  beforeEach(() => {
    mockedAction.mockReset();
  });

  it("submits the chosen CSV file and renders the import summary", async () => {
    const user = userEvent.setup();
    mockedAction.mockResolvedValue({
      status: "success",
      message:
        "Imported 12 monthly demand observations for 1 SKU. Forecasts below are up to date.",
      summary: SUMMARY_PAYLOAD,
      completedAt: 1,
    });

    render(<DemandImportForm />);

    const file = csvFile();
    await user.upload(screen.getByLabelText(/demand history csv/i), file);
    await user.click(screen.getByRole("button", { name: /import csv/i }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Imported 12 monthly demand observations for 1 SKU. Forecasts below are up to date.",
    );
    expect(screen.getByRole("status")).toHaveTextContent("BEV-001");
    expect(screen.getByRole("status")).toHaveTextContent("Sparkling Cola 330ml");
    expect(screen.getByRole("status")).toHaveTextContent("Created");
    expect(screen.getByRole("status")).toHaveTextContent("1,560 units");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Stock ledger seeded for 1 SKU with 24 movements: 1 low stock (0 out of stock).",
    );

    expect(mockedAction).toHaveBeenCalledTimes(1);
    const [previousState, formData] = mockedAction.mock.calls[0];
    expect(previousState).toEqual({ status: "idle" });
    // jsdom's FormData(form) does not copy user-event file payloads, so only the
    // presence of the multipart field is asserted here; the action tests cover
    // the uploaded File object and forecast-lib tests cover the multipart body.
    const submitted = formData.get("file");
    expect(formData.has("file")).toBe(true);
    expect(submitted).toBeInstanceOf(File);
    await waitFor(() => {
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });
  });

  it("lists row-level validation errors returned by the action and allows another attempt", async () => {
    const user = userEvent.setup();
    mockedAction
      .mockResolvedValueOnce({
        status: "error",
        message: "The CSV file was rejected. Fix the issues below and upload it again.",
        errors: {
          "line 4": "demand_qty must be a whole number greater than or equal to 0",
          "SKU BEV-001": "Demand history has a gap after 2023-05-01; months must be consecutive",
        },
      })
      .mockResolvedValueOnce({
        status: "success",
        message:
          "Imported 12 monthly demand observations for 1 SKU. Forecasts below are up to date.",
        summary: SUMMARY_PAYLOAD,
        completedAt: 2,
      });

    render(<DemandImportForm />);

    const input = screen.getByLabelText(/demand history csv/i);
    await user.upload(input, csvFile("broken.csv"));
    await user.click(screen.getByRole("button", { name: /import csv/i }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      "The CSV file was rejected. Fix the issues below and upload it again.",
    );
    expect(alert).toHaveTextContent("line 4");
    expect(alert).toHaveTextContent(
      "demand_qty must be a whole number greater than or equal to 0",
    );
    expect(alert).toHaveTextContent("SKU BEV-001");
    expect(alert).toHaveTextContent("Demand history has a gap after 2023-05-01; months must be consecutive");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", "demand-csv-help demand-csv-errors");

    await user.upload(input, csvFile("fixed.csv"));
    await user.click(screen.getByRole("button", { name: /import csv/i }));

    expect(await screen.findByRole("status")).toHaveTextContent("Imported 12 monthly");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(mockedAction).toHaveBeenCalledTimes(2);
  });

  it("disables the submit button and file input while the import is pending", async () => {
    const user = userEvent.setup();
    let resolveAction: (state: DemandImportState) => void = () => {};
    mockedAction.mockReturnValue(
      new Promise<DemandImportState>((resolve) => {
        resolveAction = resolve;
      }),
    );

    render(<DemandImportForm />);

    const input = screen.getByLabelText(/demand history csv/i) as HTMLInputElement;
    await user.upload(input, csvFile());
    await user.click(screen.getByRole("button", { name: /import csv/i }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /importing/i })).toBeDisabled();
    });
    expect(screen.getByLabelText(/demand history csv/i)).toBeDisabled();

    resolveAction({
      status: "success",
      message:
        "Imported 12 monthly demand observations for 1 SKU. Forecasts below are up to date.",
      summary: SUMMARY_PAYLOAD,
      completedAt: 3,
    });

    expect(await screen.findByRole("status")).toHaveTextContent("Imported 12 monthly");
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /import csv/i })).toBeEnabled();
    });
  });

  it("documents the CSV format and links to the sample file", () => {
    render(<DemandImportForm />);

    expect(screen.getByText(/CSV format and validation rules/i)).toBeInTheDocument();
    const sampleLink = screen.getByRole("link", { name: /download the sample csv/i });
    expect(sampleLink).toHaveAttribute("href", "/sample-demand-history.csv");
    expect(sampleLink).toHaveAttribute("download");
    expect(screen.getByLabelText(/demand history csv/i)).toHaveAttribute("accept", ".csv,text/csv");
  });
});
