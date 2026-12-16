import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { requestReportAction, type ReportRequestState } from "@/app/actions/reports";
import { ReportRequestForm } from "@/components/reports/report-request-form";

jest.mock("@/app/actions/reports", () => ({
  requestReportAction: jest.fn(),
}));

const mockedAction = requestReportAction as jest.MockedFunction<typeof requestReportAction>;

describe("ReportRequestForm", () => {
  beforeEach(() => {
    mockedAction.mockReset();
  });

  it("keeps the chosen report type after the server action resets the form", async () => {
    const user = userEvent.setup();
    mockedAction.mockResolvedValue({
      status: "success",
      message:
        "Low stock report #7 queued. Generation runs in the background and the status below updates automatically.",
      reportId: 7,
      completedAt: 1,
    });

    render(<ReportRequestForm />);

    const lowStock = screen.getByRole("radio", { name: /^Low stock/i });
    await user.click(lowStock);
    expect(lowStock).toBeChecked();

    await user.click(screen.getByRole("button", { name: /generate csv report/i }));

    expect(await screen.findByRole("status")).toHaveTextContent("Low stock report #7 queued.");
    expect(mockedAction).toHaveBeenCalledTimes(1);
    const [previousState, formData] = mockedAction.mock.calls[0];
    expect(previousState).toEqual({ status: "idle" });
    expect(formData.get("type")).toBe("LOW_STOCK");

    await waitFor(() => {
      expect(screen.getByRole("radio", { name: /^Low stock/i })).toBeChecked();
    });
    expect(screen.getByRole("radio", { name: /^Inventory summary/i })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: /^Stock movements/i })).not.toBeChecked();
  });

  it("shows an error returned by the action and keeps the selection", async () => {
    const user = userEvent.setup();
    mockedAction.mockResolvedValue({
      status: "error",
      message: "The report queue is full. Try again shortly.",
    });

    render(<ReportRequestForm />);

    await user.click(screen.getByRole("radio", { name: /^Stock movements/i }));
    await user.click(screen.getByRole("button", { name: /generate csv report/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The report queue is full. Try again shortly.",
    );
    expect(screen.getByRole("radio", { name: /^Stock movements/i })).toBeChecked();
  });

  it("disables the submit button while the request is pending", async () => {
    const user = userEvent.setup();
    let resolveAction: (state: ReportRequestState) => void = () => {};
    mockedAction.mockReturnValue(
      new Promise<ReportRequestState>((resolve) => {
        resolveAction = resolve;
      }),
    );

    render(<ReportRequestForm />);

    await user.click(screen.getByRole("button", { name: /generate csv report/i }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /queueing/i })).toBeDisabled();
    });

    resolveAction({
      status: "success",
      message: "Inventory summary report #1 queued.",
    });

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Inventory summary report #1 queued.",
    );
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /generate csv report/i })).toBeEnabled();
    });
  });
});
