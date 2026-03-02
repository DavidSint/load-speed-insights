import type { LoadTestConfig, MetricStream, FinalReport } from "./types";
import { LoadGenerator } from "./LoadGenerator";
import { BrowserManager } from "./BrowserManager";
import { StatsEngine } from "./StatsEngine";

export class LoadInsightRunner {
  private config: LoadTestConfig;
  private stream: MetricStream;
  private loadGen: LoadGenerator;
  private browserManager: BrowserManager;

  constructor(config: LoadTestConfig) {
    this.config = config;
    
    // Default fallback limits
    if (!this.config.browserInstances) {
       this.config.browserInstances = 1;
    }

    this.stream = {
      ttfb: [],
      ttlb: [],
      fcp: [],
      lcp: [],
      tbt: [],
      cls: [],
      requestsSucceeded: 0,
      requestsFailed: 0,
    };

    this.loadGen = new LoadGenerator(this.config, this.stream);
    this.browserManager = new BrowserManager(this.config, this.stream);
  }

  public async run(): Promise<FinalReport> {
    console.log(`[Core] Running Load Insights on ${this.config.url}`);
    
    // Start HTTP and Browser loaders concurrently
    await Promise.all([
      this.loadGen.start(),
      this.browserManager.start()
    ]);

    console.log(`[Core] Run completed. Aggregating results...`);
    return this.generateReport();
  }

  public getLiveMetrics(): MetricStream {
    return this.stream;
  }

  public stop() {
    this.loadGen.stop();
    this.browserManager.stop();
  }

  private generateReport(): FinalReport {
    const totalRequests = this.stream.requestsSucceeded + this.stream.requestsFailed;
    const successRate = totalRequests > 0 
       ? (this.stream.requestsSucceeded / totalRequests) * 100 
       : 0;

    return {
      config: this.config,
      totalRequests,
      successRate: Number(successRate.toFixed(2)),
      metrics: {
        ttfb: StatsEngine.calculate(this.stream.ttfb),
        ttlb: StatsEngine.calculate(this.stream.ttlb),
        fcp: StatsEngine.calculate(this.stream.fcp),
        lcp: StatsEngine.calculate(this.stream.lcp),
        tbt: StatsEngine.calculate(this.stream.tbt),
        cls: StatsEngine.calculate(this.stream.cls),
      }
    };
  }
}

export * from "./types";
