import React, { useState, useEffect, useRef } from 'react';
import { Activity, Play, Square, Settings, BarChart2, Zap } from 'lucide-react';
import type { LoadTestConfig, FinalReport } from '@load-speed/core';

// Ensure Vanilla CSS is loaded
import './index.css';

// Using straight React hooks for WebSocket management
const App: React.FC = () => {
  const [config, setConfig] = useState<LoadTestConfig>({
    url: 'https://example.com',
    rps: 10,
    durationSeconds: 10,
    browserInstances: 1,
    headers: {
      'User-Agent': 'LoadSpeedInsights/1.0',
    }
  });

  const [isRunning, setIsRunning] = useState(false);
  const [liveData, setLiveData] = useState<{
    requestsSucceeded: number;
    requestsFailed: number;
    ttfbCount: number;
    ttlbCount: number;
    fcpCount: number;
    clsCount: number;
  } | null>(null);
  
  const [report, setReport] = useState<FinalReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'TTFB' | 'TTLB' | 'FCP' | 'LCP' | 'TBT' | 'CLS'>('TTFB');

  const ws = useRef<WebSocket | null>(null);

  useEffect(() => {
    // Connect to bun backend
    ws.current = new WebSocket('ws://localhost:3000/ws');
    
    ws.current.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.type === 'LIVE_UPDATE') {
        setLiveData(msg.data);
      } else if (msg.type === 'DONE') {
        setIsRunning(false);
        setReport(msg.report);
      } else if (msg.type === 'ERROR') {
        setIsRunning(false);
        setError(msg.message);
      } else if (msg.type === 'STOPPED') {
        setIsRunning(false);
      }
    };

    return () => {
      ws.current?.close();
    };
  }, []);

  const startTest = () => {
    if (!ws.current || ws.current.readyState !== WebSocket.OPEN) {
       setError("WebSocket disconnected. Please ensure the backend is running on port 3000.");
       return;
    }
    setError(null);
    setReport(null);
    setLiveData(null);
    setIsRunning(true);
    ws.current.send(JSON.stringify({ action: 'START', config }));
  };

  const stopTest = () => {
    if (ws.current && ws.current.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify({ action: 'STOP' }));
    }
  };

  const updateHeader = (oldKey: string, newKey: string, newValue: string) => {
     const newHeaders = { ...config.headers };
     if (oldKey !== newKey) {
        delete newHeaders[oldKey];
     }
     newHeaders[newKey] = newValue;
     setConfig({...config, headers: newHeaders});
  };

  const removeHeader = (key: string) => {
     const newHeaders = { ...config.headers };
     delete newHeaders[key];
     setConfig({...config, headers: newHeaders});
  };

  const addHeader = () => {
     setConfig({...config, headers: {...config.headers, '': ''}});
  };

  const getColorForMetric = (metricName: string, value: number) => {
    if (value === 0) return 'var(--text-main)'; // Default unmeasured state
    
    // Thresholds based on Google Web Vitals (Good / Needs Improvement / Poor)
    // We add a "Perfect" tier below Good, and keep "Normal" as white
    const thresholds = {
      ttfb: { perfect: 200, good: 800, poor: 1800 },
      ttlb: { perfect: 400, good: 1000, poor: 2500 },
      fcp: { perfect: 800, good: 1800, poor: 3000 },
      lcp: { perfect: 1200, good: 2500, poor: 4000 },
      tbt: { perfect: 100, good: 200, poor: 600 },
      cls: { perfect: 0.05, good: 0.1, poor: 0.25 },
    };

    const t = thresholds[metricName.toLowerCase() as keyof typeof thresholds];
    if (!t) return 'var(--text-main)';

    if (value <= t.perfect) return 'var(--accent-success)'; // Green
    if (value <= t.good) return 'var(--text-main)'; // White (Normal)
    if (value <= t.poor) return 'var(--accent-warning)'; // Orange
    return 'var(--accent-danger)'; // Red
  };

  return (
    <div className="app-container">
      <header style={{ marginBottom: '40px' }}>
        <h1 style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Zap size={36} color="#8b5cf6" />
          Load Speed Insights
        </h1>
        <p className="subtitle">High-fidelity Web Vitals percentile load testing</p>
      </header>

      {error && (
         <div className="glass-panel" style={{ borderColor: 'rgba(239, 68, 68, 0.5)', marginBottom: '24px' }}>
            <h2 style={{ color: 'var(--accent-danger)' }}>Error</h2>
            <p>{error}</p>
         </div>
      )}

      <div className="grid-2">
        {/* CONFIGURATION PANEL */}
        <div className="glass-panel">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Settings size={20} /> Configuration
          </h2>

          <div className="form-group">
            <label>Target URL</label>
            <input 
              type="text" 
              value={config.url} 
              onChange={e => setConfig({...config, url: e.target.value})} 
              disabled={isRunning}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div className="form-group">
              <label>Requests Per Second (RPS)</label>
              <input 
                type="number" 
                value={config.rps} 
                onChange={e => setConfig({...config, rps: Number(e.target.value)})} 
                disabled={isRunning}
                min="1"
              />
            </div>
            
            <div className="form-group">
              <label>Duration (Seconds)</label>
              <input 
                type="number" 
                value={config.durationSeconds} 
                onChange={e => setConfig({...config, durationSeconds: Number(e.target.value)})} 
                disabled={isRunning}
                min="1"
              />
            </div>
          </div>

          <div className="form-group" style={{ marginTop: '8px' }}>
            <label>Concurrent Browsers (Playwright instances for Web Vitals)</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <input 
                type="range" 
                min="1" max="10" 
                value={config.browserInstances} 
                onChange={e => setConfig({...config, browserInstances: Number(e.target.value)})} 
                disabled={isRunning}
                style={{ flex: 1 }}
              />
              <span style={{ fontWeight: 600 }}>{config.browserInstances}</span>
            </div>
            <small style={{ color: 'var(--text-muted)' }}>
              (Limits memory footprint. 1-10 instances are safely supported)
            </small>
          </div>

          <div className="form-group" style={{ marginTop: '16px' }}>
            <label>Custom Headers</label>
            {Object.entries(config.headers || {}).map(([key, value], i) => (
               <div key={i} className="header-row">
                  <input type="text" placeholder="Key" value={key} onChange={e => updateHeader(key, e.target.value, value)} disabled={isRunning} />
                  <input type="text" placeholder="Value" value={value} onChange={e => updateHeader(key, key, e.target.value)} disabled={isRunning} />
                  <button onClick={() => removeHeader(key)} disabled={isRunning}>X</button>
               </div>
            ))}
            <button className="btn btn-secondary" onClick={addHeader} disabled={isRunning} style={{ marginTop: '8px', padding: '8px 16px', fontSize: '0.9rem' }}>
              + Add Header
            </button>
          </div>

          <div style={{ marginTop: '32px' }}>
            {isRunning ? (
              <button className="btn" onClick={stopTest} style={{ width: '100%', background: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)' }}>
                <Square size={20} /> Stop Test
              </button>
            ) : (
              <button className="btn" onClick={startTest} style={{ width: '100%' }}>
                <Play size={20} /> Start Run
              </button>
            )}
          </div>
        </div>

        {/* LIVE DASHBOARD / RESULTS PANEL */}
        <div className="glass-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
              <Activity size={20} /> Live Dashboard
            </h2>
            {isRunning && (
              <div className="status-indicator">
                <div className="status-dot animate-pulse" />
                Running
              </div>
            )}
            {report && (
              <div className="status-indicator" style={{ background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6' }}>
                Completed
              </div>
            )}
          </div>

          {liveData && isRunning && (
            <div className="grid-metrics">
              <div className="metric-card">
                <span className="metric-label">HTTP Sent</span>
                <div>
                  <span className="metric-value">{liveData.requestsSucceeded + liveData.requestsFailed}</span>
                </div>
              </div>
              <div className="metric-card">
                <span className="metric-label">HTTP Success</span>
                <div>
                  <span className="metric-value" style={{ color: 'var(--accent-success)' }}>{liveData.requestsSucceeded}</span>
                </div>
              </div>
              <div className="metric-card">
                <span className="metric-label">Browsers Completed</span>
                <div>
                  <span className="metric-value" style={{ color: 'var(--accent-primary)' }}>{liveData.fcpCount}</span>
                </div>
              </div>
            </div>
          )}

          {!isRunning && !report && !liveData && (
            <div style={{ height: '300px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
              <BarChart2 size={48} style={{ opacity: 0.5, marginBottom: '16px' }} />
              <p>Configure and start a test to see live metrics</p>
            </div>
          )}

          {/* FINAL REPORT */}
          {report && (
            <div style={{ marginTop: '24px', animation: 'pulse 0.5s ease-out 1 forwards' }}>
              <div style={{ display: 'flex', gap: '32px', marginBottom: '32px' }}>
                <div>
                  <div className="metric-label">Total Requests</div>
                  <div style={{ fontSize: '2.5rem', fontWeight: 700 }}>{report.totalRequests}</div>
                </div>
                <div>
                  <div className="metric-label">Success Rate</div>
                  <div style={{ fontSize: '2.5rem', fontWeight: 700, color: report.successRate > 95 ? 'var(--accent-success)' : 'var(--accent-warning)' }}>
                    {report.successRate}%
                  </div>
                </div>
              </div>
              
              <div className="metrics-nav">
                {['TTFB', 'TTLB', 'FCP', 'LCP', 'TBT', 'CLS'].map((tab) => (
                  <button 
                    key={tab} 
                    className={`nav-item ${activeTab === tab ? 'active' : ''}`}
                    onClick={() => setActiveTab(tab as 'TTFB' | 'TTLB' | 'FCP' | 'LCP' | 'TBT' | 'CLS')}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {report.metrics && report.metrics[activeTab.toLowerCase() as keyof typeof report.metrics] && (
                <div style={{ background: 'rgba(0,0,0,0.1)', borderRadius: '12px', padding: '16px', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <h3 style={{ marginBottom: '16px', color: 'var(--accent-primary)' }}>{activeTab} Analytics</h3>
                  
                  {(() => {
                    const m = report.metrics[activeTab.toLowerCase() as keyof typeof report.metrics];
                    const unit = activeTab === 'CLS' ? '' : ' ms';
                    
                    // Determine if the metric was actually uncollected
                     // FCP, LCP, TTFB, and TTLB are never legitimately 0. 
                     // TBT and CLS can be 0, but if FCP is 0 it means the page just didn't load.
                    const isMissing = m.avg === 0 && m.p99 === 0 && (
                       activeTab !== 'TBT' && activeTab !== 'CLS' ? true : report.metrics.fcp.avg === 0
                    );

                    if (isMissing) {
                       let explanation = "This metric could not be collected.";
                       if (activeTab === 'TTFB' || activeTab === 'TTLB') {
                          explanation = `${activeTab} was not collected because all HTTP requests failed or timed out before reaching the server.`;
                       } else if (activeTab === 'FCP' || activeTab === 'LCP') {
                          explanation = `${activeTab} was not collected. This typically happens if the target URL fails to render any visual content (text/images) within the browser timeout, or if Playwright is blocked by a CAPTCHA/bot-protection.`;
                       } else if (activeTab === 'TBT' || activeTab === 'CLS') {
                          explanation = `${activeTab} was not collected because the underlying page failed to load and render properly (FCP is also missing).`;
                       }

                       return (
                          <div style={{ padding: '16px', background: 'rgba(239, 68, 68, 0.1)', borderLeft: '4px solid var(--accent-danger)', color: 'var(--text-main)', borderRadius: '4px' }}>
                             <strong style={{ color: 'var(--accent-danger)', display: 'block', marginBottom: '8px' }}>Metric Uncollected</strong>
                             <p>{explanation}</p>
                          </div>
                       );
                    }

                    return (
                      <>
                        <table className="percentile-table">
                          <thead>
                            <tr>
                              <th>Metric</th>
                              <th>Average</th>
                              <th>P50</th>
                              <th>P90</th>
                              <th>P95</th>
                              <th>P99</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td style={{ fontWeight: 600 }}>Results</td>
                              <td style={{ color: getColorForMetric(activeTab, m.avg), fontWeight: 600 }}>{m.avg}{unit}</td>
                              <td style={{ color: getColorForMetric(activeTab, m.p50), fontWeight: 600 }}>{m.p50}{unit}</td>
                              <td style={{ color: getColorForMetric(activeTab, m.p90), fontWeight: 600 }}>{m.p90}{unit}</td>
                              <td style={{ color: getColorForMetric(activeTab, m.p95), fontWeight: 600 }}>{m.p95}{unit}</td>
                              <td style={{ color: getColorForMetric(activeTab, m.p99), fontWeight: 600 }}>{m.p99}{unit}</td>
                            </tr>
                          </tbody>
                        </table>
                        {(() => {
                          const color = getColorForMetric(activeTab, m.p50);
                          
                          const insights: Record<string, { description: string; good: string; warning: string; poor: string }> = {
                            TTFB: {
                              description: 'Time to First Byte measures the delay between the browser sending a request and receiving the first byte of the response. It reflects server processing time, DNS lookup, and network latency.',
                              good: 'Your server is responding quickly. TTFB under 200ms indicates excellent infrastructure and low network latency.',
                              warning: 'Server response time is elevated. Consider server-side caching, CDN usage, or reducing backend processing time.',
                              poor: 'Severe server delays detected. Investigate database queries, server load, cold starts, or geographic distance to origin.',
                            },
                            TTLB: {
                              description: 'Time to Last Byte measures the total time from sending a request to receiving the very last byte of the response body. This reflects server processing combined with network bandwidth and payload size.',
                              good: 'The full response is downloaded quickly, indicating a fast network and well-sized payload.',
                              warning: 'Download time is elevated. The payload might be too large or the network connection may be constrained. Consider enabling Gzip/Brotli compression.',
                              poor: 'The response took too long to download entirely. Audit the payload size—compress assets, minify responses, and serve static content via CDN.',
                            },
                            FCP: {
                              description: 'First Contentful Paint measures when the browser first renders any text, image, or canvas element. It signals the start of visual feedback to the user.',
                              good: 'Content appears quickly — users perceive the page as fast-loading.',
                              warning: 'Visible content is delayed. Look into render-blocking CSS/JS, large fonts loading, or slow server responses.',
                              poor: 'Users see a blank screen for too long. Prioritise critical CSS, defer non-essential scripts, and optimise font loading.',
                            },
                            LCP: {
                              description: 'Largest Contentful Paint measures when the largest visible element (hero image, heading, video) finishes rendering. It represents perceived load completeness.',
                              good: 'The main content loads swiftly — users can engage with the page almost immediately.',
                              warning: 'The largest element is slow to render. Optimise hero images (use WebP/AVIF, preload), reduce server TTFB, or lazy-load below-fold content.',
                              poor: 'The page feels incomplete for too long. Audit the largest element — ensure it\'s not blocked by JS, uses responsive sizing, and is served from a CDN.',
                            },
                            TBT: {
                              description: 'Total Blocking Time sums the blocking portions of all main-thread JavaScript tasks exceeding 50ms between FCP and Time to Interactive.',
                              good: m.avg === 0 
                                ? 'No blocking tasks detected — the main thread stays responsive throughout page load. This is an excellent result.'
                                : 'Minimal main-thread blocking — the page remains interactive during load.',
                              warning: 'Noticeable main-thread blocking. Break up large JS bundles, defer non-critical scripts, or move heavy processing to Web Workers.',
                              poor: 'Severe main-thread congestion. Users will experience input lag and unresponsive UI. Audit third-party scripts, reduce hydration cost, and code-split aggressively.',
                            },
                            CLS: {
                              description: 'Cumulative Layout Shift measures unexpected visual movement of page elements. High CLS means content jumps around as the page loads, frustrating users.',
                              good: m.avg === 0 
                                ? 'No layout shifts detected — the page layout is perfectly stable from first render.'
                                : 'Layout is mostly stable — users won\'t notice meaningful content movement.',
                              warning: 'Noticeable layout shifts occurring. Set explicit dimensions on images/embeds, use CSS `aspect-ratio`, and avoid dynamically injected content above the fold.',
                              poor: 'Severe layout instability. Users may accidentally click the wrong element. Reserve space for ads/embeds, use `font-display: optional`, and avoid inserting DOM above existing content.',
                            },
                          };

                          const insight = insights[activeTab];
                          if (!insight) return null;

                          let verdict: string;
                          let bannerColor: string;
                          let bannerBg: string;

                          if (color === 'var(--accent-success)' || (m.avg === 0 && (activeTab === 'TBT' || activeTab === 'CLS'))) {
                            verdict = insight.good;
                            bannerColor = 'var(--accent-success)';
                            bannerBg = 'rgba(16, 185, 129, 0.08)';
                          } else if (color === 'var(--accent-danger)') {
                            verdict = insight.poor;
                            bannerColor = 'var(--accent-danger)';
                            bannerBg = 'rgba(239, 68, 68, 0.08)';
                          } else if (color === 'var(--accent-warning)') {
                            verdict = insight.warning;
                            bannerColor = 'var(--accent-warning)';
                            bannerBg = 'rgba(245, 158, 11, 0.08)';
                          } else {
                            verdict = insight.good;
                            bannerColor = 'var(--text-muted)';
                            bannerBg = 'rgba(255, 255, 255, 0.03)';
                          }

                          return (
                            <div style={{ marginTop: '12px', padding: '12px', background: bannerBg, borderLeft: `4px solid ${bannerColor}`, borderRadius: '4px' }}>
                              <strong style={{ color: bannerColor }}>{verdict}</strong>
                              <p style={{ color: 'var(--text-muted)', marginTop: '6px', fontSize: '0.85rem', lineHeight: '1.5' }}>
                                {insight.description}
                              </p>
                            </div>
                          );
                        })()}
                      </>
                    );
                  })()}
                </div>
              )}
              
              <div style={{ marginTop: '32px' }}>
                 <button className="btn btn-secondary" onClick={() => {
                    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(report, null, 2));
                    const downloadAnchorNode = document.createElement('a');
                    downloadAnchorNode.setAttribute("href",     dataStr);
                    downloadAnchorNode.setAttribute("download", "load_speed_report.json");
                    document.body.appendChild(downloadAnchorNode);
                    downloadAnchorNode.click();
                    downloadAnchorNode.remove();
                 }}>
                    📥 Download JSON Report
                 </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default App;
