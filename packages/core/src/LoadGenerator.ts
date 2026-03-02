import type { LoadTestConfig, MetricStream } from "./types";

export class LoadGenerator {
  private config: LoadTestConfig;
  private stream: MetricStream;
  private abortController: AbortController;
  private running: boolean = false;

  constructor(config: LoadTestConfig, stream: MetricStream) {
    this.config = config;
    this.stream = stream;
    this.abortController = new AbortController();
  }

  public async start() {
    this.running = true;
    const intervalMs = 1000 / this.config.rps;
    const endTime = Date.now() + this.config.durationSeconds * 1000;

    console.log(`Starting load test: ${this.config.rps} RPS for ${this.config.durationSeconds}s`);

    const fireRequest = async () => {
      if (!this.running || Date.now() > endTime) return;

      const startTime = performance.now();
      try {
        const response = await fetch(this.config.url, {
          method: "GET",
          headers: this.config.headers,
          signal: this.abortController.signal,
        });

        // TTFB = time until response headers arrive (fetch resolves at this point)
        const ttfb = performance.now() - startTime;
        
        // Consume the body to release the connection for reuse
        await response.arrayBuffer();

        // TTLB = time until response body is fully downloaded
        const ttlb = performance.now() - startTime;

        if (response.ok) {
          this.stream.ttfb.push(ttfb);
          this.stream.ttlb.push(ttlb);
          this.stream.requestsSucceeded++;
        } else {
          this.stream.requestsFailed++;
        }
      } catch (err) {
        if (!this.abortController.signal.aborted) {
           this.stream.requestsFailed++;
        }
      }
    };

    // Use setInterval for constant RPS generation
    const timer = setInterval(() => {
      if (Date.now() > endTime) {
        this.stop();
        return;
      }
      fireRequest();
    }, intervalMs);

    // Wait until duration completes
    await new Promise<void>((resolve) => {
      const checkDone = setInterval(() => {
        if (!this.running) {
          clearInterval(checkDone);
          clearInterval(timer);
          resolve();
        }
      }, 100);
    });
  }

  public stop() {
    this.running = false;
    this.abortController.abort();
  }
}
