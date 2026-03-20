import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  RadialBarChart, RadialBar, PieChart, Pie,
} from "recharts";

const API = process.env.REACT_APP_API_URL || "http://localhost:8000";

// ── Design tokens ──────────────────────────────────────────────────────────────
const C = {
  bg:       "#080c10",
  surface:  "#0d1117",
  card:     "#111820",
  border:   "#1e2d3d",
  pos:      "#00d26a",
  neg:      "#ff4560",
  neu:      "#f0a500",
  accent:   "#00b4d8",
  text:     "#e6edf3",
  muted:    "#7d8590",
  glow_pos: "rgba(0,210,106,0.15)",
  glow_neg: "rgba(255,69,96,0.15)",
  glow_neu: "rgba(240,165,0,0.15)",
  glow_acc: "rgba(0,180,216,0.2)",
};

const SENTIMENT_CONFIG = {
  positive: { color: C.pos, glow: C.glow_pos, label: "BULLISH",  icon: "▲" },
  negative: { color: C.neg, glow: C.glow_neg, label: "BEARISH",  icon: "▼" },
  neutral:  { color: C.neu, glow: C.glow_neu, label: "NEUTRAL",  icon: "◆" },
};

const DEMO_HEADLINES = [
  { text: "Apple surges to record high after blowout earnings beat", ticker: "AAPL" },
  { text: "Fed signals potential rate cuts amid cooling inflation data", ticker: "SPY" },
  { text: "Tesla shares crash 12% after missing delivery targets", ticker: "TSLA" },
  { text: "Goldman Sachs upgrades NVIDIA to buy with $900 price target", ticker: "NVDA" },
  { text: "Amazon announces major layoffs in cloud division", ticker: "AMZN" },
  { text: "JPMorgan reports record quarterly profit on strong trading revenue", ticker: "JPM" },
];

// ── Utility ────────────────────────────────────────────────────────────────────
function useTypewriter(text, speed = 18) {
  const [displayed, setDisplayed] = useState("");
  useEffect(() => {
    setDisplayed("");
    if (!text) return;
    let i = 0;
    const id = setInterval(() => {
      setDisplayed(text.slice(0, i + 1));
      i++;
      if (i >= text.length) clearInterval(id);
    }, speed);
    return () => clearInterval(id);
  }, [text, speed]);
  return displayed;
}

// ── Components ─────────────────────────────────────────────────────────────────

function Ticker({ items }) {
  return (
    <div style={{ overflow: "hidden", background: C.surface, borderBottom: `1px solid ${C.border}`, padding: "6px 0" }}>
      <div style={{
        display: "flex", gap: 48, animation: "ticker 30s linear infinite",
        whiteSpace: "nowrap", fontSize: 11, fontFamily: "'IBM Plex Mono', monospace",
      }}>
        {[...items, ...items].map((h, i) => (
          <span key={i} style={{ color: C.muted }}>
            <span style={{ color: C.accent, marginRight: 6 }}>{h.ticker}</span>
            {h.text.slice(0, 48)}…
          </span>
        ))}
      </div>
    </div>
  );
}

function ConfidenceBar({ label, value, color }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
        <span style={{ fontSize: 11, color: C.muted, textTransform: "uppercase", letterSpacing: 1, fontFamily: "'IBM Plex Mono', monospace" }}>{label}</span>
        <span style={{ fontSize: 12, color, fontFamily: "'IBM Plex Mono', monospace", fontWeight: 700 }}>{(value * 100).toFixed(1)}%</span>
      </div>
      <div style={{ height: 4, background: C.border, borderRadius: 2, overflow: "hidden" }}>
        <div style={{
          height: "100%", width: `${value * 100}%`, background: color,
          borderRadius: 2, transition: "width 0.8s cubic-bezier(0.16,1,0.3,1)",
          boxShadow: `0 0 8px ${color}`,
        }} />
      </div>
    </div>
  );
}

function ResultCard({ result, index }) {
  if (!result) return null;
  const cfg = SENTIMENT_CONFIG[result.sentiment];
  const typed = useTypewriter(result.sentiment.toUpperCase(), 60);
  return (
    <div style={{
      background: C.card,
      border: `1px solid ${cfg.color}40`,
      borderRadius: 12,
      padding: 24,
      boxShadow: `0 0 40px ${cfg.glow}, inset 0 0 40px ${cfg.glow}`,
      animation: "fadeSlideIn 0.4s ease both",
      animationDelay: `${index * 0.08}s`,
    }}>
      {/* Ticker badge */}
      {result.ticker && (
        <div style={{ marginBottom: 12 }}>
          <span style={{
            background: `${cfg.color}20`, border: `1px solid ${cfg.color}60`,
            color: cfg.color, borderRadius: 4, padding: "2px 10px",
            fontSize: 11, fontFamily: "'IBM Plex Mono', monospace", fontWeight: 700, letterSpacing: 2,
          }}>
            ${result.ticker}
          </span>
        </div>
      )}

      {/* Headline */}
      <p style={{
        color: C.text, fontSize: 14, lineHeight: 1.6, marginBottom: 16,
        fontFamily: "'Sora', sans-serif", fontWeight: 500,
      }}>
        "{result.text}"
      </p>

      {/* Verdict */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
        <span style={{ fontSize: 28, color: cfg.color }}>{cfg.icon}</span>
        <div>
          <div style={{
            fontSize: 22, fontWeight: 800, color: cfg.color,
            fontFamily: "'IBM Plex Mono', monospace", letterSpacing: 3,
          }}>
            {typed}
          </div>
          <div style={{ fontSize: 11, color: C.muted, fontFamily: "'IBM Plex Mono', monospace" }}>
            {(result.confidence * 100).toFixed(1)}% confidence · {result.processing_time_ms}ms
          </div>
        </div>
      </div>

      {/* Score bars */}
      <div style={{ background: C.surface, borderRadius: 8, padding: 16 }}>
        <ConfidenceBar label="Bullish" value={result.scores.positive} color={C.pos} />
        <ConfidenceBar label="Neutral" value={result.scores.neutral}  color={C.neu} />
        <ConfidenceBar label="Bearish" value={result.scores.negative} color={C.neg} />
      </div>
    </div>
  );
}

function BatchSummary({ summary }) {
  if (!summary) return null;
  const data = [
    { name: "Bullish", value: summary.counts.positive, fill: C.pos },
    { name: "Neutral", value: summary.counts.neutral,  fill: C.neu },
    { name: "Bearish", value: summary.counts.negative, fill: C.neg },
  ];
  return (
    <div style={{
      background: C.card, border: `1px solid ${C.border}`,
      borderRadius: 12, padding: 24, marginBottom: 24,
    }}>
      <h3 style={{ color: C.text, fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, letterSpacing: 2, marginBottom: 20, textTransform: "uppercase" }}>
        Batch Summary — {summary.total} Headlines
      </h3>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, alignItems: "center" }}>
        <ResponsiveContainer width="100%" height={180}>
          <PieChart>
            <Pie data={data} dataKey="value" cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3}>
              {data.map((d, i) => <Cell key={i} fill={d.fill} />)}
            </Pie>
            <Tooltip contentStyle={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 6, color: C.text }} />
          </PieChart>
        </ResponsiveContainer>
        <div>
          {data.map(d => (
            <div key={d.name} style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
              <span style={{ color: d.fill, fontFamily: "'IBM Plex Mono', monospace", fontSize: 13 }}>{d.name}</span>
              <span style={{ color: C.text, fontFamily: "'IBM Plex Mono', monospace", fontSize: 13, fontWeight: 700 }}>{d.value}</span>
            </div>
          ))}
          <div style={{ borderTop: `1px solid ${C.border}`, paddingTop: 10, marginTop: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: C.muted, fontSize: 11, fontFamily: "'IBM Plex Mono', monospace" }}>AVG CONFIDENCE</span>
              <span style={{ color: C.accent, fontFamily: "'IBM Plex Mono', monospace", fontSize: 13, fontWeight: 700 }}>
                {(summary.avg_confidence * 100).toFixed(1)}%
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main App ───────────────────────────────────────────────────────────────────

export default function App() {
  const [mode, setMode]             = useState("single"); // "single" | "batch"
  const [input, setInput]           = useState("");
  const [ticker, setTicker]         = useState("");
  const [batchText, setBatchText]   = useState("");
  const [result, setResult]         = useState(null);
  const [batchResults, setBatchResults] = useState(null);
  const [batchSummary, setBatchSummary] = useState(null);
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState(null);
  const [modelStatus, setModelStatus] = useState(null);
  const [history, setHistory]       = useState([]);

  // Check API health
  useEffect(() => {
    axios.get(`${API}/health`)
      .then(r => setModelStatus(r.data))
      .catch(() => setModelStatus({ status: "offline" }));
  }, []);

  async function handleSingle() {
    if (!input.trim()) return;
    setLoading(true); setError(null); setResult(null);
    try {
      const { data } = await axios.post(`${API}/predict`, { text: input, ticker: ticker || null });
      setResult(data);
      setHistory(h => [data, ...h].slice(0, 20));
    } catch (e) {
      setError(e.response?.data?.detail || "API error — is the backend running?");
    } finally {
      setLoading(false);
    }
  }

  async function handleBatch() {
    const lines = batchText.split("\n").map(l => l.trim()).filter(Boolean);
    if (!lines.length) return;
    setLoading(true); setError(null); setBatchResults(null); setBatchSummary(null);
    try {
      const headlines = lines.map(l => {
        const m = l.match(/^\[([A-Z]+)\]\s*(.+)/);
        return m ? { ticker: m[1], text: m[2] } : { text: l };
      });
      const { data } = await axios.post(`${API}/predict/batch`, { headlines });
      setBatchResults(data.results);
      setBatchSummary(data.summary);
    } catch (e) {
      setError(e.response?.data?.detail || "API error");
    } finally {
      setLoading(false);
    }
  }

  function loadDemo() {
    setBatchText(DEMO_HEADLINES.map(h => `[${h.ticker}] ${h.text}`).join("\n"));
    setMode("batch");
  }

  const statusColor = modelStatus?.status === "healthy"
    ? (modelStatus.model_loaded ? C.pos : C.neu)
    : C.neg;

  return (
    <div style={{ minHeight: "100vh", background: C.bg, color: C.text, fontFamily: "'Sora', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600;700&family=Sora:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: ${C.bg}; }
        ::-webkit-scrollbar-thumb { background: ${C.border}; border-radius: 2px; }
        @keyframes fadeSlideIn { from { opacity:0; transform:translateY(12px); } to { opacity:1; transform:translateY(0); } }
        @keyframes ticker { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        @keyframes pulse { 0%,100%{opacity:1;} 50%{opacity:0.4;} }
        @keyframes spin { from{transform:rotate(0)} to{transform:rotate(360deg)} }
        @keyframes scanline { 0%{top:-10%} 100%{top:110%} }
        textarea:focus, input:focus { outline: none; }
        button:hover { filter: brightness(1.1); }
        button:active { transform: scale(0.98); }
      `}</style>

      {/* Header */}
      <header style={{
        borderBottom: `1px solid ${C.border}`,
        background: `${C.surface}cc`,
        backdropFilter: "blur(12px)",
        position: "sticky", top: 0, zIndex: 100,
      }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 24px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: 60 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{
                width: 36, height: 36, borderRadius: 8,
                background: `linear-gradient(135deg, ${C.accent}, ${C.pos})`,
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 16, fontWeight: 800,
              }}>Ψ</div>
              <div>
                <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: 0.5 }}>FinSentinel</div>
                <div style={{ fontSize: 10, color: C.muted, fontFamily: "'IBM Plex Mono', monospace", letterSpacing: 1 }}>
                  BERT · FINANCIAL NLP
                </div>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{
                width: 7, height: 7, borderRadius: "50%", background: statusColor,
                boxShadow: `0 0 6px ${statusColor}`,
                animation: loading ? "pulse 1s infinite" : "none",
              }} />
              <span style={{ fontSize: 11, color: C.muted, fontFamily: "'IBM Plex Mono', monospace" }}>
                {modelStatus?.model_loaded ? "FINBERT LIVE" : modelStatus?.status === "healthy" ? "DEMO MODE" : "OFFLINE"}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Ticker tape */}
      <Ticker items={DEMO_HEADLINES} />

      {/* Main */}
      <main style={{ maxWidth: 1100, margin: "0 auto", padding: "32px 24px" }}>

        {/* Hero */}
        <div style={{ marginBottom: 36, animation: "fadeSlideIn 0.5s ease" }}>
          <h1 style={{
            fontSize: "clamp(28px, 5vw, 48px)", fontWeight: 800,
            lineHeight: 1.15, marginBottom: 12,
            background: `linear-gradient(90deg, ${C.text}, ${C.accent})`,
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
          }}>
            Market Sentiment Intelligence
          </h1>
          <p style={{ color: C.muted, fontSize: 15, maxWidth: 560, lineHeight: 1.6 }}>
            Fine-tuned BERT model classifying financial headlines as bullish, neutral, or bearish.
            89% F1 on Reuters/Bloomberg corpus. Real-time inference via FastAPI.
          </p>
        </div>

        {/* Mode toggle + demo */}
        <div style={{ display: "flex", gap: 8, marginBottom: 24, flexWrap: "wrap" }}>
          {["single", "batch"].map(m => (
            <button key={m} onClick={() => setMode(m)} style={{
              padding: "8px 20px", borderRadius: 6, cursor: "pointer", fontSize: 12,
              fontFamily: "'IBM Plex Mono', monospace", fontWeight: 700, letterSpacing: 1,
              textTransform: "uppercase", border: `1px solid ${mode === m ? C.accent : C.border}`,
              background: mode === m ? `${C.accent}20` : "transparent",
              color: mode === m ? C.accent : C.muted, transition: "all 0.2s",
            }}>
              {m === "single" ? "Single Headline" : "Batch Analysis"}
            </button>
          ))}
          <button onClick={loadDemo} style={{
            padding: "8px 20px", borderRadius: 6, cursor: "pointer", fontSize: 12,
            fontFamily: "'IBM Plex Mono', monospace", fontWeight: 700, letterSpacing: 1,
            textTransform: "uppercase", border: `1px solid ${C.border}`,
            background: "transparent", color: C.muted, transition: "all 0.2s",
          }}>
            Load Demo ↗
          </button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 24 }}>

          {/* Input panel */}
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 24 }}>
            {mode === "single" ? (
              <>
                <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
                  <input
                    value={ticker}
                    onChange={e => setTicker(e.target.value.toUpperCase())}
                    placeholder="TICKER"
                    maxLength={6}
                    style={{
                      width: 90, padding: "10px 12px", background: C.surface, border: `1px solid ${C.border}`,
                      borderRadius: 6, color: C.accent, fontSize: 12, fontFamily: "'IBM Plex Mono', monospace",
                      fontWeight: 700, letterSpacing: 2,
                    }}
                  />
                  <input
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && handleSingle()}
                    placeholder="Enter a financial headline…"
                    style={{
                      flex: 1, minWidth: 200, padding: "10px 14px", background: C.surface,
                      border: `1px solid ${C.border}`, borderRadius: 6, color: C.text, fontSize: 14,
                    }}
                  />
                </div>
                {/* Quick demo pills */}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
                  {DEMO_HEADLINES.slice(0, 3).map((h, i) => (
                    <button key={i} onClick={() => { setInput(h.text); setTicker(h.ticker); }} style={{
                      padding: "4px 10px", borderRadius: 4, cursor: "pointer", fontSize: 11,
                      border: `1px solid ${C.border}`, background: "transparent",
                      color: C.muted, maxWidth: 240, overflow: "hidden", textOverflow: "ellipsis",
                      whiteSpace: "nowrap", fontFamily: "'IBM Plex Mono', monospace",
                    }}>
                      {h.text.slice(0, 40)}…
                    </button>
                  ))}
                </div>
                <button onClick={handleSingle} disabled={loading || !input.trim()} style={{
                  padding: "10px 28px", borderRadius: 6, cursor: "pointer", fontSize: 13,
                  fontFamily: "'IBM Plex Mono', monospace", fontWeight: 700, letterSpacing: 1,
                  border: "none", background: loading ? C.border : `linear-gradient(90deg, ${C.accent}, ${C.pos})`,
                  color: loading ? C.muted : "#000", transition: "all 0.2s",
                }}>
                  {loading ? "ANALYZING…" : "ANALYZE →"}
                </button>
              </>
            ) : (
              <>
                <p style={{ fontSize: 11, color: C.muted, marginBottom: 12, fontFamily: "'IBM Plex Mono', monospace" }}>
                  One headline per line. Optional: [TICKER] headline
                </p>
                <textarea
                  value={batchText}
                  onChange={e => setBatchText(e.target.value)}
                  placeholder={"[AAPL] Apple beats earnings by 12%\n[TSLA] Tesla misses delivery targets\nFed holds rates steady"}
                  rows={7}
                  style={{
                    width: "100%", padding: "12px 14px", background: C.surface,
                    border: `1px solid ${C.border}`, borderRadius: 6, color: C.text, fontSize: 13,
                    lineHeight: 1.7, resize: "vertical", fontFamily: "'IBM Plex Mono', monospace",
                    marginBottom: 12,
                  }}
                />
                <button onClick={handleBatch} disabled={loading || !batchText.trim()} style={{
                  padding: "10px 28px", borderRadius: 6, cursor: "pointer", fontSize: 13,
                  fontFamily: "'IBM Plex Mono', monospace", fontWeight: 700, letterSpacing: 1,
                  border: "none", background: loading ? C.border : `linear-gradient(90deg, ${C.accent}, ${C.pos})`,
                  color: loading ? C.muted : "#000", transition: "all 0.2s",
                }}>
                  {loading ? `PROCESSING…` : `RUN BATCH →`}
                </button>
              </>
            )}
          </div>

          {/* Error */}
          {error && (
            <div style={{
              background: `${C.neg}15`, border: `1px solid ${C.neg}40`, borderRadius: 8,
              padding: "12px 16px", color: C.neg, fontSize: 13, fontFamily: "'IBM Plex Mono', monospace",
            }}>
              ⚠ {error}
            </div>
          )}

          {/* Single result */}
          {result && mode === "single" && <ResultCard result={result} index={0} />}

          {/* Batch results */}
          {batchSummary && <BatchSummary summary={batchSummary} />}
          {batchResults && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: 16 }}>
              {batchResults.map((r, i) => <ResultCard key={i} result={r} index={i} />)}
            </div>
          )}

          {/* History */}
          {history.length > 0 && mode === "single" && (
            <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 20 }}>
              <div style={{ fontSize: 11, color: C.muted, fontFamily: "'IBM Plex Mono', monospace", letterSpacing: 2, marginBottom: 16, textTransform: "uppercase" }}>
                Recent Analyses
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {history.slice(0, 8).map((h, i) => {
                  const cfg = SENTIMENT_CONFIG[h.sentiment];
                  return (
                    <div key={i} onClick={() => { setInput(h.text); setTicker(h.ticker || ""); setResult(h); }}
                      style={{
                        display: "flex", alignItems: "center", gap: 12, padding: "8px 12px",
                        borderRadius: 6, cursor: "pointer", border: `1px solid ${C.border}`,
                        background: C.surface, transition: "all 0.15s",
                      }}>
                      <span style={{ color: cfg.color, fontSize: 14 }}>{cfg.icon}</span>
                      {h.ticker && <span style={{ color: C.accent, fontSize: 11, fontFamily: "'IBM Plex Mono', monospace", fontWeight: 700, minWidth: 36 }}>${h.ticker}</span>}
                      <span style={{ color: C.muted, fontSize: 12, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{h.text}</span>
                      <span style={{ color: cfg.color, fontSize: 11, fontFamily: "'IBM Plex Mono', monospace" }}>{(h.confidence * 100).toFixed(0)}%</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer style={{ borderTop: `1px solid ${C.border}`, padding: "20px 24px", textAlign: "center" }}>
        <p style={{ fontSize: 11, color: C.muted, fontFamily: "'IBM Plex Mono', monospace" }}>
          Built by{" "}
          <a href="https://github.com/TIRTH2530" target="_blank" rel="noreferrer" style={{ color: C.accent, textDecoration: "none" }}>
            TIRTH2530
          </a>
          {" "}· BERT fine-tuned on 25K Reuters/Bloomberg headlines · 89% Macro F1
        </p>
      </footer>
    </div>
  );
}
