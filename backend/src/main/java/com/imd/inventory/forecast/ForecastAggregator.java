package com.imd.inventory.forecast;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Converts the stored monthly demand series into the requested reporting
 * granularity. Monthly keeps the original points, quarterly and yearly sum
 * calendar buckets, and weekly allocates each month's quantity across the
 * Monday-start ISO weeks it touches. Weekly allocation is weighted by the
 * number of days of the month in each week and uses the largest remainder
 * method, so every month's total is preserved exactly.
 */
final class ForecastAggregator {

	record PeriodQuantity(LocalDate period, long quantity) {
	}

	private ForecastAggregator() {
	}

	static List<PeriodQuantity> aggregate(List<LocalDate> monthPeriods, List<Long> monthQuantities,
			ForecastGranularity granularity) {
		if (monthPeriods == null || monthQuantities == null
				|| monthPeriods.size() != monthQuantities.size()) {
			throw new IllegalArgumentException(
					"monthPeriods and monthQuantities must be non-null and the same size");
		}
		if (granularity == null) {
			throw new IllegalArgumentException("granularity is required");
		}
		if (monthPeriods.isEmpty()) {
			return List.of();
		}
		return switch (granularity) {
			case MONTHLY -> monthly(monthPeriods, monthQuantities);
			case QUARTERLY, YEARLY -> calendarBuckets(monthPeriods, monthQuantities, granularity);
			case WEEKLY -> weekly(monthPeriods, monthQuantities);
		};
	}

	private static List<PeriodQuantity> monthly(List<LocalDate> monthPeriods, List<Long> monthQuantities) {
		List<PeriodQuantity> points = new ArrayList<>(monthPeriods.size());
		for (int i = 0; i < monthPeriods.size(); i++) {
			points.add(new PeriodQuantity(monthPeriods.get(i), monthQuantities.get(i)));
		}
		return List.copyOf(points);
	}

	private static List<PeriodQuantity> calendarBuckets(List<LocalDate> monthPeriods,
			List<Long> monthQuantities, ForecastGranularity granularity) {
		Map<LocalDate, Long> totals = new LinkedHashMap<>();
		for (int i = 0; i < monthPeriods.size(); i++) {
			LocalDate period = monthPeriods.get(i);
			LocalDate bucket = granularity == ForecastGranularity.QUARTERLY
					? LocalDate.of(period.getYear(), ((period.getMonthValue() - 1) / 3) * 3 + 1, 1)
					: LocalDate.of(period.getYear(), 1, 1);
			totals.merge(bucket, monthQuantities.get(i), Long::sum);
		}
		return sorted(totals);
	}

	private static List<PeriodQuantity> weekly(List<LocalDate> monthPeriods, List<Long> monthQuantities) {
		Map<LocalDate, Long> totals = new LinkedHashMap<>();
		for (int i = 0; i < monthPeriods.size(); i++) {
			LocalDate monthStart = monthPeriods.get(i);
			long quantity = monthQuantities.get(i);
			int daysInMonth = monthStart.lengthOfMonth();
			LocalDate monthEnd = monthStart.plusDays(daysInMonth - 1L);

			List<LocalDate> weekStarts = new ArrayList<>();
			List<Integer> overlaps = new ArrayList<>();
			LocalDate cursor = monthStart;
			while (!cursor.isAfter(monthEnd)) {
				LocalDate weekStart = cursor.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
				LocalDate segmentEnd = weekStart.plusDays(6);
				if (segmentEnd.isAfter(monthEnd)) {
					segmentEnd = monthEnd;
				}
				int overlapDays = (int) ChronoUnit.DAYS.between(cursor, segmentEnd) + 1;
				weekStarts.add(weekStart);
				overlaps.add(overlapDays);
				cursor = segmentEnd.plusDays(1);
			}

			int weeks = weekStarts.size();
			long[] parts = new long[weeks];
			double[] remainders = new double[weeks];
			long allocated = 0;
			for (int w = 0; w < weeks; w++) {
				double exact = (double) quantity * overlaps.get(w) / daysInMonth;
				long base = (long) Math.floor(exact);
				parts[w] = base;
				remainders[w] = exact - base;
				allocated += base;
			}

			long leftover = quantity - allocated;
			boolean[] incremented = new boolean[weeks];
			while (leftover > 0) {
				int best = -1;
				for (int w = 0; w < weeks; w++) {
					if (incremented[w]) {
						continue;
					}
					if (best < 0 || remainders[w] > remainders[best]) {
						best = w;
					}
				}
				parts[best]++;
				incremented[best] = true;
				leftover--;
			}

			for (int w = 0; w < weeks; w++) {
				totals.merge(weekStarts.get(w), parts[w], Long::sum);
			}
		}
		return sorted(totals);
	}

	private static List<PeriodQuantity> sorted(Map<LocalDate, Long> totals) {
		return totals.entrySet()
				.stream()
				.sorted(Map.Entry.comparingByKey())
				.map(entry -> new PeriodQuantity(entry.getKey(), entry.getValue()))
				.toList();
	}
}
