import { formatPrice, formatTimestamp } from "@/lib/format";

describe("formatTimestamp", () => {
  it("formats ISO timestamps in UTC with a stable locale", () => {
    expect(formatTimestamp("2026-12-16T10:37:11Z")).toBe("16 Dec 2026, 10:37 UTC");
    expect(formatTimestamp("2026-12-16T23:59:59.999Z")).toBe("16 Dec 2026, 23:59 UTC");
  });

  it("returns a placeholder for invalid timestamps", () => {
    expect(formatTimestamp("not-a-date")).toBe("—");
    expect(formatTimestamp("")).toBe("—");
  });
});

describe("formatPrice", () => {
  it("always shows two decimals with a fixed locale", () => {
    expect(formatPrice(3.5)).toBe("3.50");
    expect(formatPrice(0)).toBe("0.00");
    expect(formatPrice(1234.5)).toBe("1,234.50");
  });

  it("returns a placeholder for non-finite values", () => {
    expect(formatPrice(Number.NaN)).toBe("—");
    expect(formatPrice(Number.POSITIVE_INFINITY)).toBe("—");
  });
});
