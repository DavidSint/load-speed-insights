import { chromium, type Browser } from "playwright";
import type { LoadTestConfig, MetricStream } from "./types";

export class BrowserManager {
  private config: LoadTestConfig;
  private stream: MetricStream;
  private browser: Browser | null = null;
  private running: boolean = false;

  constructor(config: LoadTestConfig, stream: MetricStream) {
    this.config = config;
    this.stream = stream;
  }

  public async start() {
    this.running = true;
    this.browser = await chromium.launch({ headless: true });

    const totalBrowsers = Math.max(1, Math.min(10, this.config.browserInstances));
    if (totalBrowsers <= 0) return; // Parachute

    const fireBrowserRequest = async () => {
      if (!this.running || !this.browser) return;
      
      const context = await this.browser.newContext({
        extraHTTPHeaders: this.config.headers
      });
      const page = await context.newPage();

      try {
        // Evaluate Web Vitals using PerformanceObserver early, before navigation
        await page.addInitScript(`
          window.__PW_METRICS = { fcp: 0, lcp: 0, tbt: 0, cls: 0 };
          
          try {
            const poPaint = new PerformanceObserver((entryList) => {
              for (const entry of entryList.getEntries()) {
                if (entry.name === 'first-contentful-paint') {
                   window.__PW_METRICS.fcp = entry.startTime;
                }
              }
            });
            poPaint.observe({ type: 'paint', buffered: true });
          } catch (e) { }

          try {
            const poLcp = new PerformanceObserver((entryList) => {
              for (const entry of entryList.getEntries()) {
                window.__PW_METRICS.lcp = Math.max(window.__PW_METRICS.lcp, entry.startTime);
              }
            });
            poLcp.observe({ type: 'largest-contentful-paint', buffered: true });
          } catch (e) { }

          try {
            const poCls = new PerformanceObserver((entryList) => {
               for (const entry of entryList.getEntries()) {
                  if (!entry.hadRecentInput) {
                     window.__PW_METRICS.cls += entry.value || 0;
                  }
               }
            });
            poCls.observe({ type: 'layout-shift', buffered: true });
          } catch (e) { }
          
          try {
            const poTbt = new PerformanceObserver((entryList) => {
               for (const entry of entryList.getEntries()) {
                  if (entry.duration > 50) {
                     window.__PW_METRICS.tbt += (entry.duration - 50);
                  }
               }
            });
            poTbt.observe({ type: 'longtask', buffered: true });
          } catch (e) { }
        `);

        await page.goto(this.config.url, { waitUntil: "load" });
        
        // Wait briefly after load to allow late scripts and layout shifts to settle
        await new Promise(r => setTimeout(r, 1000));

        // Simulate a small user interaction to finalize LCP reporting.
        // The LCP spec stops emitting entries only after user input, so without
        // this step the PerformanceObserver callback may never fire in headless mode.
        await page.mouse.click(0, 0).catch(() => {});
        await new Promise(r => setTimeout(r, 200));

        const metrics = await page.evaluate(() => {
          const m = (globalThis as any).__PW_METRICS as {fcp: number, lcp: number, tbt: number, cls: number};

          // Fallback: query the performance timeline directly in case the
          // PerformanceObserver callbacks didn't fire (common for LCP in headless).
          if (m.lcp === 0) {
            try {
              const lcpEntries = (performance as any).getEntriesByType('largest-contentful-paint');
              if (lcpEntries.length > 0) {
                m.lcp = lcpEntries[lcpEntries.length - 1]?.startTime ?? 0;
              }
            } catch (e) {}
          }

          if (m.fcp === 0) {
            try {
              const paintEntries = (performance as any).getEntriesByType('paint');
              for (const entry of paintEntries) {
                if (entry.name === 'first-contentful-paint') {
                  m.fcp = entry.startTime;
                }
              }
            } catch (e) {}
          }

          return m;
        });

        if (metrics.fcp > 0) this.stream.fcp.push(metrics.fcp);
        if (metrics.lcp > 0) this.stream.lcp.push(metrics.lcp);
        this.stream.tbt.push(metrics.tbt);
        this.stream.cls.push(metrics.cls);

      } catch (err) {
        console.error("Browser failed", err);
      } finally {
        await context.close();
      }
    };

    const endTime = Date.now() + this.config.durationSeconds * 1000;

    const runBrowserLoop = async () => {
      while (this.running && Date.now() < endTime) {
        await fireBrowserRequest();
      }
    };

    // Spawn `totalBrowsers` concurrent loops
    const loops = Array.from({ length: totalBrowsers }).map(() => runBrowserLoop());

    // Wait until duration completes or all loops cleanly exit
    await new Promise<void>((resolve) => {
      const checkDone = setInterval(() => {
        if (!this.running || Date.now() > endTime) {
          clearInterval(checkDone);
          resolve();
        }
      }, 100);
    });
    
    // Wait for the last standing requests to finish or abort gracefully
    await Promise.allSettled(loops);

    // Clean up the browser so the process can exit
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  public async stop() {
    this.running = false;
    if (this.browser) {
       await this.browser.close();
       this.browser = null;
    }
  }
}
