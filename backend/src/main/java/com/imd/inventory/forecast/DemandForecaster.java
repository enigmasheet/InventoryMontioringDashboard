package com.imd.inventory.forecast;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * Deterministic monthly demand forecaster. Series with at least 24 months use
 * multiplicative seasonal decomposition (12 monthly indices), a linear trend
 * fitted to the deseasonalized series, and seasonality reapplied to the trend.
 * Shorter series fall back to the average of the most recent up to 6 months.
 */
public final class DemandForecaster {

	private static final int SEASONAL_MIN_MONTHS = 24;

	private static final int MOVING_AVERAGE_WINDOW = 6;

	private static final int MONTHS_PER_YEAR = 12;

	private DemandForecaster() {
	}

	public enum Model {
		SEASONAL_TREND, MOVING_AVERAGE
	}

	public record Outcome(Model model, List<LocalDate> periods, List<Long> quantities,
			List<Double> seasonalIndices) {
	}

	/**
	 * Forecasts the {@code horizon} months following the last observed period.
	 * {@code periods} must be ordered, consecutive months with matching
	 * quantities.
	 */
	public static Outcome forecast(List<LocalDate> periods, List<Integer> quantities, int horizon) {
		if (periods == null || quantities == null || periods.isEmpty()
				|| periods.size() != quantities.size()) {
			throw new IllegalArgumentException("periods and quantities must be non-empty and the same size");
		}
		if (horizon < 1) {
			throw new IllegalArgumentException("horizon must be at least 1");
		}
		int n = periods.size();
		LocalDate lastPeriod = periods.get(n - 1);
		List<LocalDate> futurePeriods = new ArrayList<>(horizon);
		for (int h = 1; h <= horizon; h++) {
			futurePeriods.add(lastPeriod.plusMonths(h));
		}

		if (n < SEASONAL_MIN_MONTHS) {
			int window = Math.min(MOVING_AVERAGE_WINDOW, n);
			long sum = 0;
			for (int i = n - window; i < n; i++) {
				sum += quantities.get(i);
			}
			long average = Math.max(0, Math.round((double) sum / window));
			List<Long> forecasted = new ArrayList<>(horizon);
			for (int h = 0; h < horizon; h++) {
				forecasted.add(average);
			}
			return new Outcome(Model.MOVING_AVERAGE, List.copyOf(futurePeriods), List.copyOf(forecasted),
					List.of());
		}

		double[] monthSums = new double[MONTHS_PER_YEAR];
		int[] monthCounts = new int[MONTHS_PER_YEAR];
		double overallSum = 0;
		for (int i = 0; i < n; i++) {
			int monthIndex = periods.get(i).getMonthValue() - 1;
			monthSums[monthIndex] += quantities.get(i);
			monthCounts[monthIndex]++;
			overallSum += quantities.get(i);
		}
		double overallMean = overallSum / n;
		double[] seasonalIndices = new double[MONTHS_PER_YEAR];
		for (int month = 0; month < MONTHS_PER_YEAR; month++) {
			if (overallMean == 0.0) {
				seasonalIndices[month] = 1.0;
			}
			else if (monthCounts[month] == 0) {
				seasonalIndices[month] = 1.0;
			}
			else {
				double monthMean = monthSums[month] / monthCounts[month];
				seasonalIndices[month] = monthMean / overallMean;
			}
		}
		List<Double> indexList = Arrays.stream(seasonalIndices).boxed().toList();

		if (overallSum == 0.0) {
			List<Long> zeros = new ArrayList<>(horizon);
			for (int h = 0; h < horizon; h++) {
				zeros.add(0L);
			}
			return new Outcome(Model.SEASONAL_TREND, List.copyOf(futurePeriods), List.copyOf(zeros), indexList);
		}

		double[] deseasonalized = new double[n];
		double sumY = 0;
		for (int i = 0; i < n; i++) {
			double index = seasonalIndices[periods.get(i).getMonthValue() - 1];
			deseasonalized[i] = index == 0.0 ? 0.0 : quantities.get(i) / index;
			sumY += deseasonalized[i];
		}

		double meanX = (n - 1) / 2.0;
		double meanY = sumY / n;
		double numerator = 0;
		double denominator = 0;
		for (int i = 0; i < n; i++) {
			double dx = i - meanX;
			numerator += dx * (deseasonalized[i] - meanY);
			denominator += dx * dx;
		}
		double slope = denominator == 0.0 ? 0.0 : numerator / denominator;
		double intercept = meanY - slope * meanX;

		List<Long> forecasted = new ArrayList<>(horizon);
		for (int h = 1; h <= horizon; h++) {
			double trend = intercept + slope * (n - 1 + h);
			if (trend < 0.0) {
				trend = 0.0;
			}
			double index = seasonalIndices[futurePeriods.get(h - 1).getMonthValue() - 1];
			double value = trend * index;
			forecasted.add(value <= 0.0 ? 0L : Math.round(value));
		}
		return new Outcome(Model.SEASONAL_TREND, List.copyOf(futurePeriods), List.copyOf(forecasted), indexList);
	}
}
