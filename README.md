# Load Speed Insights

**Load Speed Insights** is a modern, high-fidelity load-testing tool that measures real Web Vitals (FCP, LCP, TTFB, TTLB, TBT, CLS) alongside standard requests-per-second (RPS) metrics.

Unlike traditional load testers that only benchmark server response times, this tool orchestrates real headless Playwright browsers continuously during the load test. This provides a true representation of how your page loads, paints, and shifts under heavy traffic, rendering detailed percentile analytics (Average, P50, P90, P95, P99).

## Features

- **True Web Vitals Under Load**: Tracks First Contentful Paint (FCP), Largest Contentful Paint (LCP), Total Blocking Time (TBT), Cumulative Layout Shift (CLS), Time To First Byte (TTFB), and Time To Last Byte (TTLB).
- **Customizable Traffic**: Set exact RPS targets and overall test durations.
- **Percentile Analytics**: Detailed performance bucketing out-of-the-box (Avg, p50, p90, p95, p99).
- **Playwright Orchestration**: Spawns fully controllable, isolated headless browser instances that loop constantly.
- **Premium Dashboard**: A beautifully designed, glassmorphism-inspired dark mode UI.
- **Smart Analytics**: Real-time insights explaining the context of your final metric scores based on Google Chrome guidelines.
- **Exportable Reports**: One-click download of test results in JSON format for external tooling.

## Tech Stack

- **Runtime**: [Bun](https://bun.sh/) (for ultra-fast fetch operations and native TypeScript support)
- **Frontend**: Vite + React + Vanilla CSS
- **Backend**: Bun WebSocket Server
- **Core Orchestration**: Playwright, PerformanceObserver API
- **Architecture**: Monorepo using Bun Workspaces (`packages/core` & `apps/web`)

## Prerequisites

- [Bun](https://bun.sh/) installed locally.

## Getting Started

1. **Install dependencies**. This will also automatically trigger the `postinstall` script to download necessary headless Playwright browser binaries.

   ```bash
   bun install
   ```

2. **Start the development servers**. This boots up both the backend WebSocket API and the frontend UI concurrently.

   ```bash
   bun run dev
   ```

3. Open your browser to `http://localhost:5173` to view the Load Speed Insights UI.

## Usage

1. Enter your **Target URL**.
2. Configure your desired **Requests Per Second (RPS)** and **Duration**.
3. Set your **Concurrent Browsers**. This defines how many Playwright instances will be spun up in parallel to gather Web Vitals data. Between `1-10` is recommended to prevent local machine memory exhaustion.
4. Add any custom headers if your test requires authentication (e.g., Bearer tokens, cookies).
5. Hit **Start Run** and watch the live dashboard.

### CLI

Run load tests directly from your terminal without the web UI:

```bash
# Basic test
bun run cli https://example.com

# Custom RPS, duration, and browser count
bun run cli https://example.com --rps 50 --duration 30 --browsers 5

# With auth header and JSON export
bun run cli https://api.example.com --header "Authorization:Bearer tok_123" --output report.json

# HTTP-only mode (skip Playwright browsers)
bun run cli https://example.com --no-browser
```

**CLI Options:**

| Flag                   | Description                     | Default |
| ---------------------- | ------------------------------- | ------- |
| `--rps <n>`            | Requests per second             | `10`    |
| `--duration <s>`       | Test duration in seconds        | `10`    |
| `--browsers <1-10>`    | Concurrent Playwright instances | `2`     |
| `--header <Key:Value>` | Custom header (repeatable)      | —       |
| `--output <path>`      | Save JSON report to file        | —       |
| `--no-browser`         | Skip browser metrics            | `false` |

## License

This project is open-sourced software licensed under the [MIT license](LICENSE).
