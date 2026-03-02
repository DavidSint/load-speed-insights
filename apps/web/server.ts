import { serve } from "bun";
import { LoadInsightRunner } from "@load-speed/core";

const PORT = 3000;
let activeRunner: LoadInsightRunner | null = null;
let broadcastInterval: ReturnType<typeof setInterval> | null = null;

const server = serve({
  port: PORT,
  async fetch(req, server) {
    const url = new URL(req.url);

    // Upgrade to WebSocket
    if (url.pathname === "/ws") {
      const upgraded = server.upgrade(req);
      if (upgraded) return undefined;
      return new Response("Upgrade failed", { status: 400 });
    }

    // Static SPA routing logic for Production
    // For dev, Vite runs on a separate port and connects here
    // But since this is Bun, let's keep it simple: API is on :3000, Vite UI dev server acts as proxy
    return new Response("API Running", { status: 200 });
  },
  websocket: {
    message(ws, message) {
      try {
        const payload = JSON.parse(message as string);
        
        if (payload.action === "START") {
          if (activeRunner) {
            activeRunner.stop();
          }

          const { config } = payload;
          activeRunner = new LoadInsightRunner(config);
          
          // Broadcast live metrics every 500ms
          broadcastInterval = setInterval(() => {
            if (activeRunner) {
              const metrics = activeRunner.getLiveMetrics();
              // Only send lengths to save bandwidth, UI shows aggregate counts
              ws.send(JSON.stringify({ 
                type: 'LIVE_UPDATE', 
                data: {
                  requestsSucceeded: metrics.requestsSucceeded,
                  requestsFailed: metrics.requestsFailed,
                  ttfbCount: metrics.ttfb.length,
                  ttlbCount: metrics.ttlb.length,
                  fcpCount: metrics.fcp.length,
                  clsCount: metrics.cls.length,
                } 
              }));
            }
          }, 500);

          // Run in background
          activeRunner.run().then((report) => {
             ws.send(JSON.stringify({ type: 'DONE', report }));
             if (broadcastInterval) clearInterval(broadcastInterval);
             activeRunner = null;
          }).catch(err => {
             ws.send(JSON.stringify({ type: 'ERROR', message: err.message }));
             if (broadcastInterval) clearInterval(broadcastInterval);
             activeRunner = null;
          });
        } else if (payload.action === "STOP") {
          if (activeRunner) {
            activeRunner.stop();
            activeRunner = null;
          }
          if (broadcastInterval) clearInterval(broadcastInterval);
          ws.send(JSON.stringify({ type: 'STOPPED' }));
        }
      } catch (err) {
        console.error("WS error:", err);
      }
    },
    open() {
      console.log("Client connected");
    },
    close() {
      console.log("Client disconnected");
      if (activeRunner) {
        activeRunner.stop();
        activeRunner = null;
      }
      if (broadcastInterval) clearInterval(broadcastInterval);
    }
  }
});

console.log(`Backend API Server running on port ${server.port}`);

// Simple proxy logic for Vite config
