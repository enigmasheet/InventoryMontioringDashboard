package com.imd.inventory.forecast;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

class ForecastAggregatorTest {

	private static List<LocalDate> months(LocalDate start, int count) {
		List<LocalDate> periods = new ArrayList<>(count);
		for (int i = 0; i < count; i++) {
			periods.add(start.plusMonths(i));
		}
		return periods;
	}

	@Test
	void monthlyKeepsEveryPointUnchanged() {
		List<LocalDate> periods = months(LocalDate.of(2025, 11, 1), 3);
		List<Long> quantities = List.of(10L, 20L, 30L);

		List<ForecastAggregator.PeriodQuantity> result = ForecastAggregator.aggregate(periods, quantities,
				ForecastGranularity.MONTHLY);

		assertThat(result).containsExactly(
				new ForecastAggregator.PeriodQuantity(LocalDate.of(2025, 11, 1), 10),
				new ForecastAggregator.PeriodQuantity(LocalDate.of(2025, 12, 1), 20),
				new ForecastAggregator.PeriodQuantity(LocalDate.of(2026, 1, 1), 30));
	}

	@Test
	void quarterlySumsMonthsByCalendarQuarter() {
		List<LocalDate> periods = months(LocalDate.of(2025, 1, 1), 6);
		List<Long> quantities = List.of(10L, 20L, 30L, 40L, 50L, 60L);

		List<ForecastAggregator.PeriodQuantity> result = ForecastAggregator.aggregate(periods, quantities,
				ForecastGranularity.QUARTERLY);

		assertThat(result).containsExactly(
				new ForecastAggregator.PeriodQuantity(LocalDate.of(2025, 1, 1), 60),
				new ForecastAggregator.PeriodQuantity(LocalDate.of(2025, 4, 1), 150));
	}

	@Test
	void quarterlyHandlesPartialFinalQuarterAcrossYears() {
		List<LocalDate> periods = months(LocalDate.of(2025, 10, 1), 5);
		List<Long> quantities = List.of(1L, 2L, 3L, 4L, 5L);

		List<ForecastAggregator.PeriodQuantity> result = ForecastAggregator.aggregate(periods, quantities,
				ForecastGranularity.QUARTERLY);

		assertThat(result).containsExactly(
				new ForecastAggregator.PeriodQuantity(LocalDate.of(2025, 10, 1), 6),
				new ForecastAggregator.PeriodQuantity(LocalDate.of(2026, 1, 1), 9));
	}

	@Test
	void yearlySumsTwelveCalendarMonths() {
		List<LocalDate> periods = months(LocalDate.of(2024, 1, 1), 24);
		List<Long> quantities = new ArrayList<>();
		for (int i = 0; i < 24; i++) {
			quantities.add((long) (i + 1));
		}

		List<ForecastAggregator.PeriodQuantity> result = ForecastAggregator.aggregate(periods, quantities,
				ForecastGranularity.YEARLY);

		assertThat(result).containsExactly(
				new ForecastAggregator.PeriodQuantity(LocalDate.of(2024, 1, 1), 78),
				new ForecastAggregator.PeriodQuantity(LocalDate.of(2025, 1, 1), 222));
	}

	@Test
	void weeklyAllocatesMonthTotalsByOverlappingDaysWithLargestRemainders() {
		// January 2026 starts on Thursday: 4 days in the week of Dec 29 2025,
		// three full weeks, and 6 days in the week of Jan 26.
		List<ForecastAggregator.PeriodQuantity> result = ForecastAggregator.aggregate(
				List.of(LocalDate.of(2026, 1, 1)), List.of(100L), ForecastGranularity.WEEKLY);

		assertThat(result).containsExactly(
				new ForecastAggregator.PeriodQuantity(LocalDate.of(2025, 12, 29), 13),
				new ForecastAggregator.PeriodQuantity(LocalDate.of(2026, 1, 5), 23),
				new ForecastAggregator.PeriodQuantity(LocalDate.of(2026, 1, 12), 23),
				new ForecastAggregator.PeriodQuantity(LocalDate.of(2026, 1, 19), 22),
				new ForecastAggregator.PeriodQuantity(LocalDate.of(2026, 1, 26), 19));
		assertThat(result.stream().mapToLong(ForecastAggregator.PeriodQuantity::quantity).sum()).isEqualTo(100);
	}

	@Test
	void weeklyMergesSharedBoundaryWeeksAcrossMonths() {
		// December 2025 starts on Monday and January 2026 starts on Thursday, so
		// the week of 2025-12-29 receives days from both months.
		List<LocalDate> periods = months(LocalDate.of(2025, 12, 1), 2);
		List<Long> quantities = List.of(310L, 310L);

		List<ForecastAggregator.PeriodQuantity> result = ForecastAggregator.aggregate(periods, quantities,
				ForecastGranularity.WEEKLY);

		assertThat(result).extracting(ForecastAggregator.PeriodQuantity::period).containsExactly(
				LocalDate.of(2025, 12, 1), LocalDate.of(2025, 12, 8), LocalDate.of(2025, 12, 15),
				LocalDate.of(2025, 12, 22), LocalDate.of(2025, 12, 29), LocalDate.of(2026, 1, 5),
				LocalDate.of(2026, 1, 12), LocalDate.of(2026, 1, 19), LocalDate.of(2026, 1, 26));
		assertThat(result).extracting(ForecastAggregator.PeriodQuantity::quantity)
				.containsExactly(70L, 70L, 70L, 70L, 70L, 70L, 70L, 70L, 60L);
		assertThat(result.stream().mapToLong(ForecastAggregator.PeriodQuantity::quantity).sum()).isEqualTo(620);
	}

	@Test
	void weeklyPreservesZeroMonthsAndTotalsAcrossALongSeries() {
		List<LocalDate> periods = months(LocalDate.of(2025, 1, 1), 12);
		List<Long> quantities = new ArrayList<>();
		for (int i = 0; i < 12; i++) {
			quantities.add(i == 3 ? 0L : (long) (i * 13 + 7));
		}

		List<ForecastAggregator.PeriodQuantity> result = ForecastAggregator.aggregate(periods, quantities,
				ForecastGranularity.WEEKLY);

		long monthlyTotal = quantities.stream().mapToLong(Long::longValue).sum();
		assertThat(result.stream().mapToLong(ForecastAggregator.PeriodQuantity::quantity).sum())
				.isEqualTo(monthlyTotal);
		assertThat(result).extracting(ForecastAggregator.PeriodQuantity::period).isSorted();
		assertThat(result).allSatisfy(
				point -> assertThat(point.period().getDayOfWeek()).isEqualTo(DayOfWeek.MONDAY));
	}

	@Test
	void returnsEmptyListForEmptyInputAndRejectsMismatchedLists() {
		assertThat(ForecastAggregator.aggregate(List.of(), List.of(), ForecastGranularity.WEEKLY)).isEmpty();
		assertThatThrownBy(() -> ForecastAggregator.aggregate(List.of(), List.of(1L), ForecastGranularity.MONTHLY))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> ForecastAggregator.aggregate(List.of(), List.of(), null))
				.isInstanceOf(IllegalArgumentException.class);
	}
}
