import type { PercentileStats } from "./types";

export class StatsEngine {
  public static calculate(data: number[]): PercentileStats {
    if (data.length === 0) {
      return { avg: 0, p50: 0, p90: 0, p95: 0, p99: 0 };
    }

    // Sort ascending for percentiles
    const sorted = [...data].sort((a, b) => a - b);
    const sum = sorted.reduce((acc, val) => acc + val, 0);

    return {
      avg: Number((sum / sorted.length).toFixed(2)),
      p50: this.getPercentile(sorted, 50),
      p90: this.getPercentile(sorted, 90),
      p95: this.getPercentile(sorted, 95),
      p99: this.getPercentile(sorted, 99),
    };
  }

  private static getPercentile(sortedData: number[], percentile: number): number {
    if (sortedData.length === 0) return 0;
    const index = Math.ceil((percentile / 100) * sortedData.length) - 1;
    const value = sortedData[Math.max(0, index)];
    return value !== undefined ? Number(value.toFixed(2)) : 0;
  }
}
