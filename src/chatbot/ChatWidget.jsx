import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  X,
  Send,
  Square,
  Trash2,
  Database,
  ChevronDown,
  Sparkles,
  Maximize2,
  Minimize2,
  Cpu,
  ShieldCheck,
  ArrowUpRight,
} from "lucide-react";

// Floating Robotic AI chat box of the Master System. Asks /api/chat (read-only text-to-SQL), shows the answer as it is written and
// the rows as a table. The table is rendered here from the real rows, so the numbers never pass through the AI's text.

const STORE_KEY = "master-chat-v2";
const MAX_SHOWN_ROWS = 50;
const MAX_SAVED_ROWS = 20;
const EXAMPLES = [
  "Bhole Traders ka kitna DO pending hai?",
  "Aaj kitne trucks dispatch hue aur kitne done hain?",
  "Mera aaj ka pending checklist ya delegation task dikhao",
  "Last month ke coal offer letters kitne the?",
];

// Custom futuristic Robotic AI Mascot SVG (animated visor eyes & antenna beacon)
function RobotMascot({ size = 34, glowing = true }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 select-none"
    >
      {/* Antenna */}
      <line x1="32" y1="7" x2="32" y2="16" stroke="#FCA5A5" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="6" r="4" fill="#38BDF8">
        {glowing && <animate attributeName="opacity" values="1;0.4;1" dur="1.8s" repeatCount="indefinite" />}
      </circle>

      {/* Side Ear Pods */}
      <rect x="6" y="27" width="6" height="16" rx="3" fill="#CBD5E1" />
      <rect x="52" y="27" width="6" height="16" rx="3" fill="#CBD5E1" />

      {/* Head Shell */}
      <rect x="11" y="16" width="42" height="36" rx="13" fill="url(#botHeadGrad)" stroke="#FFFFFF" strokeWidth="2.2" />

      {/* Dark Glass Visor */}
      <rect x="16" y="23" width="32" height="17" rx="7" fill="#0F172A" stroke="#334155" strokeWidth="1.2" />

      {/* Glowing Cyber Eyes */}
      <ellipse cx="25" cy="31.5" rx="3.4" ry="4" fill="#38BDF8">
        {glowing && <animate attributeName="ry" values="4;4;0.5;4;4" dur="4s" repeatCount="indefinite" />}
      </ellipse>
      <ellipse cx="39" cy="31.5" rx="3.4" ry="4" fill="#38BDF8">
        {glowing && <animate attributeName="ry" values="4;4;0.5;4;4" dur="4s" repeatCount="indefinite" />}
      </ellipse>
      {/* Eye Highlights */}
      <circle cx="24" cy="29.8" r="1.1" fill="#E0F2FE" />
      <circle cx="38" cy="29.8" r="1.1" fill="#E0F2FE" />

      {/* Friendly LED Smile */}
      <path d="M26 44.5C28.5 47 35.5 47 38 44.5" stroke="#BAE6FD" strokeWidth="2.4" strokeLinecap="round" />

      {/* Neck / Core Glow */}
      <rect x="24" y="52" width="16" height="5" rx="2.5" fill="#94A3B8" />
      <defs>
        <linearGradient id="botHeadGrad" x1="11" y1="16" x2="53" y2="52" gradientUnits="userSpaceOnUse">
          <stop stopColor="#EF4444" />
          <stop offset="1" stopColor="#991B1B" />
        </linearGradient>
      </defs>
    </svg>
  );
}

const currentUserName = () => {
  try { return localStorage.getItem("user-name") || ""; } catch { return ""; }
};

const readUser = () => {
  try {
    return {
      name: localStorage.getItem("user-name") || "",
      role: localStorage.getItem("role") || "",
      department: localStorage.getItem("department") || "",
    };
  } catch {
    return { name: "", role: "", department: "" };
  }
};

// The saved chat belongs to the user who wrote it: another login on the same tab starts empty
const loadMessages = () => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE_KEY) || "{}");
    if (!saved || saved.user !== currentUserName() || !Array.isArray(saved.messages)) return [];
    return saved.messages.filter((m) => m.role === "user" || m.content || m.result).map((m) => ({ ...m, loading: false }));
  } catch {
    return [];
  }
};

// keep the saved copy small: the first rows are enough to recognise an old answer
const slim = (m) =>
  m.result && m.result.rows.length > MAX_SAVED_ROWS
    ? { ...m, result: { ...m.result, rows: m.result.rows.slice(0, MAX_SAVED_ROWS), truncated: true } }
    : m;

const saveMessages = (messages) => {
  try {
    const settled = messages.filter((m) => !m.loading).slice(-30).map(slim);
    sessionStorage.setItem(STORE_KEY, JSON.stringify({ user: currentUserName(), messages: settled }));
  } catch { /* storage full or unavailable */ }
};

// ----- tiny safe markdown: **bold**, "- " bullets, line breaks (built as React elements, never as HTML)
const inline = (text) =>
  text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part
  );

function RichText({ text }) {
  const blocks = [];
  let bullets = [];
  const flush = () => {
    if (bullets.length) {
      blocks.push(
        <ul key={`u${blocks.length}`} className="list-disc pl-5 my-1 space-y-0.5">
          {bullets.map((b, i) => <li key={i}>{inline(b)}</li>)}
        </ul>
      );
      bullets = [];
    }
  };
  text.split("\n").forEach((line) => {
    const m = line.match(/^\s*[-*•]\s+(.*)$/);
    if (m) bullets.push(m[1]);
    else { flush(); if (line.trim()) blocks.push(<p key={`p${blocks.length}`} className="my-1">{inline(line)}</p>); }
  });
  flush();
  return <div>{blocks}</div>;
}

// ----- result table
const ID_LIKE = /(^|_)(id|no|number|code|phone|mobile|year)$/i;
const prettyHeader = (c) => c.replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());

// Only columns the database reports as numbers are formatted; text such as "007" or a bill number is left exactly as it is.
const formatNumber = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  if (Math.abs(n) >= 1e15) return String(value); // beyond safe integers: show the database's own text
  return n.toLocaleString("en-IN", { maximumFractionDigits: Math.abs(n) < 1 && n !== 0 ? 6 : 3 });
};

const formatCell = (value, column, isNumeric) => {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (isNumeric && !ID_LIKE.test(column)) return formatNumber(value);
  return String(value);
};

function ResultTable({ result }) {
  const { columns, rows, truncated, sql } = result;
  // result.numeric comes from the database column types; without it nothing is reformatted
  const numeric = useMemo(() => columns.map((c, i) => !!result.numeric?.[i] && !ID_LIKE.test(c)), [columns, result.numeric]);
  if (rows.length === 0) return null;
  const shown = rows.slice(0, MAX_SHOWN_ROWS);
  // a single value (a count, a total) is clearer as a big number than as a one-cell table
  const single = rows.length === 1 && columns.length === 1;
  return (
    <div className="mt-2">
      {single ? (
        <div className="inline-flex items-baseline gap-2 rounded-xl border border-red-100 bg-gradient-to-br from-red-50 to-white px-3.5 py-2 shadow-2xs">
          <span className="text-2xl font-extrabold tracking-tight text-red-600">
            {formatCell(rows[0][0], columns[0], numeric[0])}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {prettyHeader(columns[0])}
          </span>
        </div>
      ) : (
        <div className="max-h-64 overflow-auto rounded-xl border border-slate-200/90 shadow-2xs">
          <table className="min-w-full text-[11px]">
            <thead className="sticky top-0 bg-slate-900 text-white">
              <tr>
                {columns.map((c, i) => (
                  <th
                    key={i}
                    className={`px-2.5 py-2 font-bold tracking-wide whitespace-nowrap ${numeric[i] ? "text-right" : "text-left"}`}
                  >
                    {prettyHeader(c)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shown.map((row, ri) => (
                <tr key={ri} className={`${ri % 2 ? "bg-slate-50/80" : "bg-white"} hover:bg-red-50/40 transition-colors`}>
                  {row.map((cell, ci) => (
                    <td
                      key={ci}
                      className={`px-2.5 py-1.5 text-slate-800 whitespace-nowrap ${numeric[ci] ? "text-right font-semibold tabular-nums" : "text-left"}`}
                    >
                      {formatCell(cell, columns[ci], numeric[ci])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500">
        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">
          {rows.length}{truncated ? "+" : ""} row{rows.length === 1 ? "" : "s"}
          {rows.length > MAX_SHOWN_ROWS ? ` · first ${MAX_SHOWN_ROWS} shown` : ""}
          {truncated ? " · cut off" : ""}
        </span>
        <details className="text-right">
          <summary className="cursor-pointer select-none inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors">
            <Database size={10} className="text-sky-600" /> SQL Query
          </summary>
          <pre className="mt-1.5 max-w-[320px] overflow-auto rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-left text-[10px] text-emerald-300 whitespace-pre-wrap shadow-inner">
            {sql}
          </pre>
        </details>
      </div>
    </div>
  );
}

let nextId = 1;
const newId = () => `m${Date.now()}-${nextId++}`;

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState(loadMessages);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);   // set synchronously: two clicks in one tick must not start two requests
  const abortRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    saveMessages(messages);
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, open]);

  // every update targets one assistant message by id, so a cleared chat or a late event can never write into another bubble
  const patch = (id, change) =>
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...(typeof change === "function" ? change(m) : change) } : m)));

  const send = async (text) => {
    const question = (text ?? input).trim();
    if (!question || busyRef.current) return;
    busyRef.current = true;
    setInput("");
    setBusy(true);

    const history = messages.filter((m) => !m.error && !m.loading).slice(-6).map((m) => ({ role: m.role, content: m.content || "", sql: m.result?.sql }));
    const id = newId();
    setMessages((prev) => [...prev, { id: newId(), role: "user", content: question }, { id, role: "assistant", content: "", status: "Samajh raha hoon…", loading: true }]);

    const controller = new AbortController();
    abortRef.current = controller;
    let finished = false;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: question, history, user: readUser() }),
        signal: controller.signal,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Server error ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let match;
        while ((match = /\r?\n\r?\n/.exec(buffer))) {
          const line = buffer.slice(0, match.index).trim();
          buffer = buffer.slice(match.index + match[0].length);
          if (!line.startsWith("data:")) continue;
          let ev;
          try { ev = JSON.parse(line.slice(5)); } catch { continue; }
          if (ev.type === "status") patch(id, { status: ev.text });
          else if (ev.type === "result") patch(id, { result: { columns: ev.columns, numeric: ev.numeric, rows: ev.rows, truncated: ev.truncated, sql: ev.sql } });
          else if (ev.type === "token") patch(id, (m) => ({ content: (m.content || "") + ev.text }));
          else if (ev.type === "error") { finished = true; patch(id, { content: ev.text, error: true }); }
          else if (ev.type === "done") finished = true;
        }
      }
      // the connection ended without "done": the function was cut off or the network dropped
      if (!finished) patch(id, (m) => ({ error: true, content: m.content ? `${m.content}\n\n(Jawab adhura reh gaya, dobara poochhiye.)` : "Connection toot gaya. Kripya dobara koshish karein." }));
      patch(id, { loading: false, status: "" });
    } catch (err) {
      if (err.name === "AbortError") patch(id, (m) => ({ loading: false, status: "", content: m.content || "Roka gaya." }));
      else patch(id, { loading: false, status: "", error: true, content: err.message || "Server se connect nahi ho paya." });
    } finally {
      busyRef.current = false;
      setBusy(false);
      abortRef.current = null;
    }
  };

  const clearChat = () => { abortRef.current?.abort(); setMessages([]); };
  const onKeyDown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } };

  if (readUser().role.trim().toLowerCase() !== "superadmin") {
    return null;
  }

  return (
    <div className="fixed bottom-5 right-5 z-[9999] print:hidden">
      <style>{`
        @keyframes botFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-4px); }
        }
        @keyframes botRing {
          0% { transform: scale(0.95); opacity: 0.7; }
          70% { transform: scale(1.28); opacity: 0; }
          100% { transform: scale(1.28); opacity: 0; }
        }
        .animate-bot-float { animation: botFloat 3.2s ease-in-out infinite; }
        .animate-bot-ring { animation: botRing 2.4s cubic-bezier(0.2, 0.8, 0.2, 1) infinite; }
      `}</style>

      {open && (
        <div
          className={`mb-3.5 flex flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_20px_60px_-15px_rgba(15,23,42,0.35)] transition-all duration-300 ${
            expanded
              ? "h-[min(680px,85vh)] w-[min(680px,94vw)]"
              : "h-[min(580px,80vh)] w-[min(410px,92vw)]"
          }`}
        >
          {/* Futuristic Robotic Cyber Header */}
          <div className="relative overflow-hidden bg-gradient-to-r from-slate-950 via-[#7f0008] to-red-600 px-4 py-3 text-white shadow-md">
            <div
              className="pointer-events-none absolute inset-0 opacity-15"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.6) 1px, transparent 0)",
                backgroundSize: "14px 14px",
              }}
            />
            <div className="relative flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-900/80 border border-white/20 shadow-inner">
                  <RobotMascot size={30} glowing />
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-slate-950 bg-emerald-400" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-extrabold tracking-tight">Master AI Bot</span>
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-400/20 border border-sky-300/30 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sky-200">
                      <Cpu size={9} /> AI
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10.5px] text-red-100/90">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Online · Live SQL · Read-Only</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {messages.length > 0 && (
                  <button
                    onClick={clearChat}
                    title="Clear chat"
                    className="rounded-xl p-1.5 text-white/80 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
                <button
                  onClick={() => setExpanded((e) => !e)}
                  title={expanded ? "Compact view" : "Expand view"}
                  className="hidden sm:inline-flex rounded-xl p-1.5 text-white/80 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
                >
                  {expanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                </button>
                <button
                  onClick={() => setOpen(false)}
                  title="Minimize"
                  className="rounded-xl p-1.5 text-white/80 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
                >
                  <ChevronDown size={18} />
                </button>
              </div>
            </div>
          </div>

          {/* Chat Feed */}
          <div className="flex-1 space-y-3.5 overflow-y-auto bg-gradient-to-b from-slate-50 via-slate-50 to-white p-3.5 text-[13px] text-slate-800">
            {messages.length === 0 && (
              <div className="space-y-3.5 pt-1">
                {/* Robotic Welcome Card */}
                <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                  <div className="flex items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 shadow-md ring-2 ring-red-100">
                      <RobotMascot size={38} glowing />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="font-extrabold text-slate-900 text-sm">Namaste! Main hoon Master AI Bot</p>
                        <Sparkles size={14} className="text-amber-500 shrink-0" />
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Apne business, dispatch, trucks ya stock ke baare me kuch bhi poochhiye. Main live database se exact report nikal kar deta hoon.
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          <ShieldCheck size={10} /> 100% Read-Only Safe
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 border border-sky-200 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                          <Database size={10} /> Real-time SQL
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Quick Suggestions */}
                <div>
                  <div className="mb-1.5 px-1 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                    Try asking me
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {EXAMPLES.map((q) => (
                      <button
                        key={q}
                        onClick={() => send(q)}
                        className="group flex items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-white px-3 py-2.5 text-left text-xs font-medium text-slate-700 shadow-2xs transition-all hover:border-red-300 hover:bg-red-50/50 hover:text-red-700 cursor-pointer"
                      >
                        <span>{q}</span>
                        <ArrowUpRight
                          size={14}
                          className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-red-600"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {messages.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-xs bg-gradient-to-br from-red-600 to-red-700 px-3.5 py-2.5 text-white shadow-sm">
                    {m.content}
                  </div>
                </div>
              ) : (
                <div key={m.id} className="flex items-start gap-2 justify-start">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-slate-900 shadow-xs ring-1 ring-slate-200">
                    <RobotMascot size={22} glowing={!!m.loading} />
                  </div>
                  <div
                    className={`min-w-0 max-w-[90%] rounded-2xl rounded-tl-xs border bg-white px-3.5 py-2.5 shadow-xs ${
                      m.error ? "border-red-200 bg-red-50/40 text-red-700" : "border-slate-200/80"
                    }`}
                  >
                    {m.result && <ResultTable result={m.result} />}
                    {m.content && (
                      <div className={m.result ? "mt-2 border-t border-slate-100 pt-2" : ""}>
                        <RichText text={m.content} />
                      </div>
                    )}
                    {m.loading && (
                      <div className="mt-1 flex items-center gap-2 text-xs font-medium text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <span className="h-1.5 w-1.5 rounded-full bg-sky-500 animate-bounce [animation-delay:0ms]" />
                          <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-bounce [animation-delay:150ms]" />
                          <span className="h-1.5 w-1.5 rounded-full bg-sky-500 animate-bounce [animation-delay:300ms]" />
                        </span>
                        <span>{m.status || "Processing…"}</span>
                      </div>
                    )}
                  </div>
                </div>
              )
            )}
            <div ref={bottomRef} />
          </div>

          {/* Command Input Bar */}
          <div className="border-t border-slate-200/90 bg-white p-2.5">
            <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-1.5 focus-within:border-red-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-red-100 transition-all">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                rows={1}
                maxLength={1000}
                placeholder="Ask Master AI Bot anything…"
                className="max-h-24 min-h-[36px] flex-1 resize-none bg-transparent px-2.5 py-1.5 text-sm text-slate-800 placeholder:text-slate-400 outline-none"
              />
              {busy ? (
                <button
                  onClick={() => abortRef.current?.abort()}
                  title="Stop generating"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-700 hover:bg-slate-300 transition-colors cursor-pointer"
                >
                  <Square size={15} />
                </button>
              ) : (
                <button
                  onClick={() => send()}
                  disabled={!input.trim()}
                  title="Send message"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-red-600 to-red-700 text-white shadow-xs hover:brightness-110 disabled:opacity-35 transition-all cursor-pointer"
                >
                  <Send size={15} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Futuristic Robotic Floating Launcher */}
      <div className="flex items-center justify-end gap-2.5">
        {!open && (
          <button
            onClick={() => setOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-slate-900/95 px-3 py-1.5 text-[11px] font-bold text-white shadow-lg backdrop-blur-md hover:bg-slate-800 transition-all cursor-pointer"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Ask AI Bot</span>
            <Sparkles size={11} className="text-sky-400" />
          </button>
        )}

        <button
          onClick={() => setOpen((o) => !o)}
          title={open ? "Close AI Bot" : "Open Master AI Bot"}
          className={`group relative flex h-14 w-14 items-center justify-center rounded-full shadow-[0_10px_30px_rgba(220,38,38,0.45)] transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer ${
            open
              ? "bg-slate-900 text-white ring-2 ring-slate-300"
              : "bg-gradient-to-br from-slate-900 via-[#8f0009] to-red-600 text-white ring-2 ring-white/80 animate-bot-float"
          }`}
        >
          {!open && (
            <span className="pointer-events-none absolute inset-0 rounded-full bg-red-500/40 animate-bot-ring" />
          )}
          {open ? (
            <X size={22} className="relative z-10" />
          ) : (
            <div className="relative z-10 flex items-center justify-center">
              <RobotMascot size={38} glowing />
            </div>
          )}
        </button>
      </div>
    </div>
  );
}
