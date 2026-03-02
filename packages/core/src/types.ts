export interface LoadTestConfig {
  url: string;
  rps: number;
  durationSeconds: number;
  browserInstances: number;
  headers?: Record<string, string>;
}

export interface MetricStream {
  ttfb: number[];
  ttlb: number[];
  fcp: number[];
  lcp: number[];
  tbt: number[];
  cls: number[];
  requestsSucceeded: number;
  requestsFailed: number;
}

export interface PercentileStats {
  avg: number;
  p50: number;
  p90: number;
  p95: number;
  p99: number;
}

export interface FinalReport {
  config: LoadTestConfig;
  successRate: number;
  totalRequests: number;
  metrics: {
    ttfb: PercentileStats;
    ttlb: PercentileStats;
    fcp: PercentileStats;
    lcp: PercentileStats;
    tbt: PercentileStats;
    cls: PercentileStats;
  };
}
