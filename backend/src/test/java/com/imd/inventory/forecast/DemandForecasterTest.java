package com.imd.inventory.forecast;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.function.IntFunction;

import org.junit.jupiter.api.Test;

class DemandForecasterTest {

	private static final LocalDate START = LocalDate.of(2023, 1, 1);

	@Test
	void forecastsZeroTrendSeriesWithSeasonalPatternExactly() {
		List<LocalDate> periods = periods(24);
		// Each month always has demand 10 * month number, so the seasonal index
		// removes the pattern and the flat trend restores it for future months.
		List<Integer> quantities = new ArrayList<>();
		for (int i = 0; i < 24; i++) {
			quantities.add(10 * periods.get(i).getMonthValue());
		}

		DemandForecaster.Outcome outcome = DemandForecaster.forecast(periods, quantities, 12);

		assertThat(outcome.model()).isEqualTo(DemandForecaster.Model.SEASONAL_TREND);
		assertThat(outcome.periods()).hasSize(12);
		assertThat(outcome.periods().get(0)).isEqualTo(LocalDate.of(2025, 1, 1));
		assertThat(outcome.periods().get(11)).isEqualTo(LocalDate.of(2025, 12, 1));
		assertThat(outcome.quantities()).containsExactly(10L, 20L, 30L, 40L, 50L, 60L, 70L, 80L, 90L, 100L,
				110L, 120L);
		assertThat(outcome.seasonalIndices()).hasSize(12);
		assertThat(outcome.seasonalIndices().get(0)).isLessThan(outcome.seasonalIndices().get(11));
	}

	@Test
	void forecastsConstantSeriesAtItsLevel() {
		List<LocalDate> periods = periods(36);
		List<Integer> quantities = constant(36, 120);

		DemandForecaster.Outcome outcome = DemandForecaster.forecast(periods, quantities, 12);

		assertThat(outcome.model()).isEqualTo(DemandForecaster.Model.SEASONAL_TREND);
		assertThat(outcome.quantities()).containsOnly(120L);
		assertThat(outcome.seasonalIndices()).allSatisfy(index -> assertThat(index).isEqualTo(1.0));
	}

	@Test
	void usesRecentSixMonthAverageForShortSeries() {
		List<LocalDate> periods = periods(18);
		List<Integer> quantities = new ArrayList<>();
		for (int i = 0; i < 12; i++) {
			quantities.add(5);
		}
		quantities.addAll(List.of(10, 20, 30, 40, 50, 60));

		DemandForecaster.Outcome outcome = DemandForecaster.forecast(periods, quantities, 12);

		assertThat(outcome.model()).isEqualTo(DemandForecaster.Model.MOVING_AVERAGE);
		assertThat(outcome.periods().get(0)).isEqualTo(LocalDate.of(2024, 7, 1));
		assertThat(outcome.quantities()).containsOnly(35L);
		assertThat(outcome.seasonalIndices()).isEmpty();
	}

	@Test
	void roundsMovingAverageToWholeUnits() {
		List<Integer> quantities = new ArrayList<>(List.of(9, 9, 9, 9, 9, 9));
		quantities.addAll(List.of(1, 2, 1, 2, 1, 2));

		DemandForecaster.Outcome outcome = DemandForecaster.forecast(periods(12), quantities, 3);

		// The last six observations average 1.5, which rounds half-up to 2.
		assertThat(outcome.quantities()).containsOnly(2L);
	}

	@Test
	void returnsZerosForAllZeroSeries() {
		DemandForecaster.Outcome outcome = DemandForecaster.forecast(periods(24), constant(24, 0), 12);

		assertThat(outcome.model()).isEqualTo(DemandForecaster.Model.SEASONAL_TREND);
		assertThat(outcome.quantities()).containsOnly(0L);
	}

	@Test
	void continuesUpwardTrendWithPositiveSeasonalPeaks() {
		List<LocalDate> periods = periods(48);
		List<Integer> quantities = new ArrayList<>();
		for (int i = 0; i < 48; i++) {
			quantities.add(100 + 5 * i);
		}

		DemandForecaster.Outcome outcome = DemandForecaster.forecast(periods, quantities, 12);

		assertThat(outcome.model()).isEqualTo(DemandForecaster.Model.SEASONAL_TREND);
		assertThat(outcome.quantities()).hasSize(12);
		assertThat(outcome.quantities()).allSatisfy(quantity -> assertThat(quantity).isPositive());
		assertThat(outcome.quantities().get(11)).isGreaterThan(outcome.quantities().get(0));
		long forecastTotal = outcome.quantities().stream().mapToLong(Long::longValue).sum();
		long lastHistoryYear = quantities.subList(36, 48).stream().mapToLong(Integer::longValue).sum();
		assertThat(forecastTotal).isGreaterThan(lastHistoryYear);
	}

	@Test
	void clampsFallingTrendForecastsAtZero() {
		List<LocalDate> periods = periods(24);
		List<Integer> quantities = new ArrayList<>();
		for (int i = 0; i < 24; i++) {
			quantities.add(Math.max(0, 100 - 10 * i));
		}

		DemandForecaster.Outcome outcome = DemandForecaster.forecast(periods, quantities, 12);

		assertThat(outcome.quantities()).allSatisfy(quantity -> assertThat(quantity).isGreaterThanOrEqualTo(0L));
		assertThat(outcome.quantities().get(11)).isZero();
	}

	@Test
	void rejectsInvalidArguments() {
		assertThatThrownBy(() -> DemandForecaster.forecast(List.of(), List.of(), 12))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> DemandForecaster.forecast(periods(3), constant(2, 1), 12))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> DemandForecaster.forecast(periods(12), constant(12, 1), 0))
				.isInstanceOf(IllegalArgumentException.class);
	}

	@Test
	void backtestMeasuresHoldoutErrorsAgainstTheSameForecaster() {
		// The 21-month training window is below 24 months, so the forecast for the
		// held-out months falls back to the trailing 6-month average of 10.
		List<Integer> quantities = new ArrayList<>(constant(21, 10));
		quantities.addAll(List.of(20, 30, 40));

		DemandForecaster.BacktestOutcome outcome = DemandForecaster.backtest(periods(24), quantities, 3);

		assertThat(outcome.holdoutMonths()).isEqualTo(3);
		assertThat(outcome.mae()).isEqualByComparingTo("20.00");
		assertThat(outcome.mape()).isEqualByComparingTo("63.89");
	}

	@Test
	void backtestReturnsZeroErrorForPerfectlyPredictedSeries() {
		DemandForecaster.BacktestOutcome outcome = DemandForecaster.backtest(periods(24), constant(24, 50), 3);

		assertThat(outcome.mae()).isEqualByComparingTo("0.00");
		assertThat(outcome.mape()).isEqualByComparingTo("0.00");
	}

	@Test
	void backtestReturnsNullMapeWhenAllHeldOutActualsAreZero() {
		DemandForecaster.BacktestOutcome outcome = DemandForecaster.backtest(periods(24), constant(24, 0), 3);

		assertThat(outcome.mae()).isEqualByComparingTo("0.00");
		assertThat(outcome.mape()).isNull();
	}

	@Test
	void backtestRejectsInvalidHoldoutSizes() {
		assertThatThrownBy(() -> DemandForecaster.backtest(periods(12), constant(12, 5), 0))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> DemandForecaster.backtest(periods(12), constant(12, 5), 12))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> DemandForecaster.backtest(periods(2), constant(1, 5), 1))
				.isInstanceOf(IllegalArgumentException.class);
	}

	private static List<LocalDate> periods(int months) {
		List<LocalDate> periods = new ArrayList<>();
		for (int i = 0; i < months; i++) {
			periods.add(START.plusMonths(i));
		}
		return periods;
	}

	private static List<Integer> constant(int months, int value) {
		return generate(months, ignored -> value);
	}

	private static List<Integer> generate(int months, IntFunction<Integer> value) {
		List<Integer> values = new ArrayList<>();
		for (int i = 0; i < months; i++) {
			values.add(value.apply(i));
		}
		return values;
	}
}
