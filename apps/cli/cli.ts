#!/usr/bin/env bun

import { LoadInsightRunner } from "@load-speed/core";
import type { LoadTestConfig } from "@load-speed/core";

const PURPLE = "\x1b[35m";
const GREEN = "\x1b[32m";
const YELLOW = "\x1b[33m";
const RED = "\x1b[31m";
const CYAN = "\x1b[36m";
const DIM = "\x1b[2m";
const BOLD = "\x1b[1m";
const RESET = "\x1b[0m";

function printBanner() {
  console.log(`
${PURPLE}${BOLD}  ⚡ Load Speed Insights ${RESET}${DIM}v1.0.0${RESET}
${DIM}  High-fidelity Web Vitals load testing${RESET}
`);
}

function printHelp() {
  printBanner();
  console.log(`${BOLD}USAGE${RESET}
  ${CYAN}bun run apps/cli/cli.ts${RESET} ${DIM}<url>${RESET} [options]
  ${CYAN}load-speed${RESET} ${DIM}<url>${RESET} [options]

${BOLD}ARGUMENTS${RESET}
  ${GREEN}<url>${RESET}                  Target URL to test ${DIM}(required)${RESET}

${BOLD}OPTIONS${RESET}
  ${YELLOW}--rps${RESET} <number>         Requests per second ${DIM}(default: 10)${RESET}
  ${YELLOW}--duration${RESET} <seconds>   Test duration in seconds ${DIM}(default: 10)${RESET}
  ${YELLOW}--browsers${RESET} <1-10>      Concurrent Playwright instances ${DIM}(default: 2)${RESET}
  ${YELLOW}--header${RESET} <Key:Value>   Custom header ${DIM}(repeatable)${RESET}
  ${YELLOW}--output${RESET} <path>        Save JSON report to file
  ${YELLOW}--no-browser${RESET}           Skip browser metrics (HTTP-only mode)
  ${YELLOW}--help${RESET}                 Show this help message

${BOLD}EXAMPLES${RESET}
  ${DIM}# Basic test${RESET}
  ${CYAN}load-speed${RESET} https://example.com

  ${DIM}# High RPS with custom duration${RESET}
  ${CYAN}load-speed${RESET} https://example.com --rps 50 --duration 30

  ${DIM}# With auth header and JSON output${RESET}
  ${CYAN}load-speed${RESET} https://api.example.com --header "Authorization:Bearer tok_123" --output report.json

  ${DIM}# HTTP-only (no Playwright browsers)${RESET}
  ${CYAN}load-speed${RESET} https://example.com --no-browser
`);
}

function parseArgs(args: string[]): { url: string; config: Partial<LoadTestConfig>; outputPath: string | null; noBrowser: boolean } | null {
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    printHelp();
    return null;
  }

  const url = args[0];
  if (!url || url.startsWith("-")) {
    console.error(`${RED}Error: First argument must be a URL${RESET}`);
    printHelp();
    return null;
  }

  let rps = 10;
  let duration = 10;
  let browsers = 2;
  let outputPath: string | null = null;
  let noBrowser = false;
  const headers: Record<string, string> = {};

  for (let i = 1; i < args.length; i++) {
    const arg = args[i];
    const next = args[i + 1];

    switch (arg) {
      case "--rps": {
        const val = Number(next);
        if (isNaN(val) || val < 1) {
          console.error(`${RED}Error: --rps must be a positive number${RESET}`);
          return null;
        }
        rps = val;
        i++;
        break;
      }
      case "--duration": {
        const val = Number(next);
        if (isNaN(val) || val < 1) {
          console.error(`${RED}Error: --duration must be a positive number${RESET}`);
          return null;
        }
        duration = val;
        i++;
        break;
      }
      case "--browsers": {
        const val = Number(next);
        if (isNaN(val) || val < 1 || val > 10) {
          console.error(`${RED}Error: --browsers must be between 1 and 10${RESET}`);
          return null;
        }
        browsers = val;
        i++;
        break;
      }
      case "--header": {
        if (!next || !next.includes(":")) {
          console.error(`${RED}Error: --header must be in "Key:Value" format${RESET}`);
          return null;
        }
        const colonIdx = next.indexOf(":");
        headers[next.slice(0, colonIdx).trim()] = next.slice(colonIdx + 1).trim();
        i++;
        break;
      }
      case "--output": {
        if (!next) {
          console.error(`${RED}Error: --output requires a file path${RESET}`);
          return null;
        }
        outputPath = next;
        i++;
        break;
      }
      case "--no-browser":
        noBrowser = true;
        break;
      default:
        console.error(`${RED}Error: Unknown option "${arg}"${RESET}`);
        printHelp();
        return null;
    }
  }

  return {
    url,
    config: { url, rps, durationSeconds: duration, browserInstances: browsers, headers },
    outputPath,
    noBrowser,
  };
}

function colorForMetric(name: string, value: number): string {
  if (value === 0) return DIM;
  const thresholds: Record<string, { good: number; poor: number }> = {
    ttfb: { good: 800, poor: 1800 },
    ttlb: { good: 1000, poor: 2500 },
    fcp: { good: 1800, poor: 3000 },
    lcp: { good: 2500, poor: 4000 },
    tbt: { good: 200, poor: 600 },
    cls: { good: 0.1, poor: 0.25 },
  };
  const t = thresholds[name];
  if (!t) return RESET;
  if (value <= t.good) return GREEN;
  if (value <= t.poor) return YELLOW;
  return RED;
}

function formatVal(value: number, isCls: boolean): string {
  if (isCls) return value.toFixed(3);
  return `${value.toFixed(2)} ms`;
}

const COL = 14;

function printMetricRow(label: string, key: string, stats: { avg: number; p50: number; p90: number; p95: number; p99: number }, isCls: boolean = false) {
  const c = colorForMetric(key, stats.p50);
  console.log(
    `  ${BOLD}${label.padEnd(6)}${RESET}` +
    `${c}${formatVal(stats.avg, isCls).padStart(COL)}${RESET}` +
    `${c}${formatVal(stats.p50, isCls).padStart(COL)}${RESET}` +
    `${c}${formatVal(stats.p90, isCls).padStart(COL)}${RESET}` +
    `${c}${formatVal(stats.p95, isCls).padStart(COL)}${RESET}` +
    `${c}${formatVal(stats.p99, isCls).padStart(COL)}${RESET}`
  );
}

function printTableHeader() {
  console.log(
    `  ${DIM}${"".padEnd(6)}` +
    `${"avg".padStart(COL)}` +
    `${"p50".padStart(COL)}` +
    `${"p90".padStart(COL)}` +
    `${"p95".padStart(COL)}` +
    `${"p99".padStart(COL)}${RESET}`
  );
}

async function run() {
  const parsed = parseArgs(process.argv.slice(2));
  if (!parsed) return;

  const { url, config, outputPath, noBrowser } = parsed;

  const finalConfig: LoadTestConfig = {
    url,
    rps: config.rps ?? 10,
    durationSeconds: config.durationSeconds ?? 10,
    browserInstances: noBrowser ? 0 : (config.browserInstances ?? 2),
    headers: config.headers,
  };

  printBanner();

  console.log(`${BOLD}Configuration${RESET}`);
  console.log(`  ${DIM}URL:${RESET}        ${CYAN}${finalConfig.url}${RESET}`);
  console.log(`  ${DIM}RPS:${RESET}        ${finalConfig.rps}`);
  console.log(`  ${DIM}Duration:${RESET}   ${finalConfig.durationSeconds}s`);
  console.log(`  ${DIM}Browsers:${RESET}   ${noBrowser ? `${DIM}disabled${RESET}` : finalConfig.browserInstances}`);
  if (finalConfig.headers && Object.keys(finalConfig.headers).length > 0) {
    console.log(`  ${DIM}Headers:${RESET}    ${Object.entries(finalConfig.headers).map(([k, v]) => `${k}: ${v}`).join(", ")}`);
  }
  console.log();

  const spinner = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
  let frame = 0;
  const startTime = Date.now();

  const spinnerInterval = setInterval(() => {
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    process.stdout.write(`\r  ${PURPLE}${spinner[frame % spinner.length]}${RESET} Running load test... ${DIM}${elapsed}s elapsed${RESET}  `);
    frame++;
  }, 80);

  const runner = new LoadInsightRunner(finalConfig);

  process.on("SIGINT", () => {
    clearInterval(spinnerInterval);
    process.stdout.write("\r");
    console.log(`\n${YELLOW}⚠ Test interrupted by user${RESET}\n`);
    runner.stop();
    process.exit(0);
  });

  const report = await runner.run();

  clearInterval(spinnerInterval);
  process.stdout.write("\r" + " ".repeat(60) + "\r");

  console.log(`${GREEN}${BOLD}✓ Test completed${RESET}\n`);

  console.log(`${BOLD}Summary${RESET}`);
  console.log(`  ${DIM}Total Requests:${RESET}  ${report.totalRequests}`);
  const rateColor = report.successRate > 95 ? GREEN : report.successRate > 80 ? YELLOW : RED;
  console.log(`  ${DIM}Success Rate:${RESET}    ${rateColor}${BOLD}${report.successRate}%${RESET}`);
  console.log();

  console.log(`${BOLD}HTTP Metrics${RESET}`);
  printTableHeader();
  printMetricRow("TTFB", "ttfb", report.metrics.ttfb);
  printMetricRow("TTLB", "ttlb", report.metrics.ttlb);
  console.log();

  if (!noBrowser) {
    console.log(`${BOLD}Browser Metrics (Web Vitals)${RESET}`);
    printTableHeader();
    printMetricRow("FCP", "fcp", report.metrics.fcp);
    printMetricRow("LCP", "lcp", report.metrics.lcp);
    printMetricRow("TBT", "tbt", report.metrics.tbt);
    printMetricRow("CLS", "cls", report.metrics.cls, true);
    console.log();
  }

  if (outputPath) {
    await Bun.write(outputPath, JSON.stringify(report, null, 2));
    console.log(`${GREEN}✓${RESET} Report saved to ${CYAN}${outputPath}${RESET}\n`);
  }
}

run().catch((err) => {
  console.error(`${RED}${BOLD}Fatal error:${RESET} ${err.message}`);
  process.exit(1);
});
