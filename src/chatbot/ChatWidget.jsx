import React, { useEffect, useMemo, useRef, useState } from "react";
import { MessageCircle, X, Send, Square, Trash2, Database, Loader2, ChevronDown } from "lucide-react";

// Floating chat box of the Master System. Asks /api/chat (read-only text-to-SQL), shows the answer as it is written and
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
        <div className="text-2xl font-bold text-red-600">{formatCell(rows[0][0], columns[0], numeric[0])}</div>
      ) : (
        <div className="max-h-64 overflow-auto rounded-lg border border-slate-200">
          <table className="min-w-full text-[11px]">
            <thead className="sticky top-0 bg-slate-100">
              <tr>
                {columns.map((c, i) => (
                  <th key={i} className={`px-2 py-1.5 font-semibold text-slate-700 whitespace-nowrap ${numeric[i] ? "text-right" : "text-left"}`}>{prettyHeader(c)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((row, ri) => (
                <tr key={ri} className={ri % 2 ? "bg-slate-50" : "bg-white"}>
                  {row.map((cell, ci) => (
                    <td key={ci} className={`px-2 py-1 text-slate-800 whitespace-nowrap ${numeric[ci] ? "text-right tabular-nums" : "text-left"}`}>{formatCell(cell, columns[ci], numeric[ci])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500">
        <span>
          {rows.length}{truncated ? "+" : ""} row{rows.length === 1 ? "" : "s"}
          {rows.length > MAX_SHOWN_ROWS ? ` · first ${MAX_SHOWN_ROWS} shown` : ""}
          {truncated ? " · result cut off" : ""}
        </span>
        <details className="text-right">
          <summary className="cursor-pointer select-none inline-flex items-center gap-1 text-slate-500 hover:text-slate-700"><Database size={10} /> SQL used</summary>
          <pre className="mt-1 max-w-[300px] overflow-auto rounded bg-slate-900 p-2 text-left text-[10px] text-green-300 whitespace-pre-wrap">{sql}</pre>
        </details>
      </div>
    </div>
  );
}

let nextId = 1;
const newId = () => `m${Date.now()}-${nextId++}`;

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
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

  return (
    <div className="fixed bottom-5 right-5 z-[9999] print:hidden">
      {open && (
        <div className="mb-3 flex h-[min(560px,80vh)] w-[min(400px,92vw)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-gradient-to-r from-red-600 to-red-500 px-4 py-3 text-white">
            <div>
              <div className="text-sm font-bold">Master AI Assistant</div>
              <div className="text-[10px] opacity-90">Live data · read-only · kuch bhi poochhiye</div>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button onClick={clearChat} title="Clear chat" className="rounded-full p-1.5 hover:bg-white/20"><Trash2 size={15} /></button>
              )}
              <button onClick={() => setOpen(false)} title="Close" className="rounded-full p-1.5 hover:bg-white/20"><ChevronDown size={18} /></button>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3 text-[13px] text-slate-800">
            {messages.length === 0 && (
              <div>
                <div className="rounded-xl bg-white p-3 shadow-sm">
                  <p className="font-semibold">Namaste! 👋</p>
                  <p className="mt-1 text-slate-600">Apne business data ke baare me kuch bhi poochhiye. Main sirf data padhta hoon, kuch badalta nahi.</p>
                </div>
                <div className="mt-3 flex flex-col gap-2">
                  {EXAMPLES.map((q) => (
                    <button key={q} onClick={() => send(q)} className="rounded-xl border border-red-100 bg-white px-3 py-2 text-left text-xs text-red-700 hover:bg-red-50">{q}</button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-red-600 px-3 py-2 text-white">{m.content}</div>
                </div>
              ) : (
                <div key={m.id} className="flex justify-start">
                  <div className={`max-w-[95%] rounded-2xl rounded-bl-sm bg-white px-3 py-2 shadow-sm ${m.error ? "border border-red-200 text-red-700" : ""}`}>
                    {m.result && <ResultTable result={m.result} />}
                    {m.content && <div className={m.result ? "mt-2 border-t border-slate-100 pt-2" : ""}><RichText text={m.content} /></div>}
                    {m.loading && (
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                        <Loader2 size={13} className="animate-spin" /> {m.status || "…"}
                      </div>
                    )}
                  </div>
                </div>
              )
            )}
            <div ref={bottomRef} />
          </div>

          <div className="flex items-end gap-2 border-t border-slate-200 bg-white p-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              rows={1}
              maxLength={1000}
              placeholder="Apna sawal likhiye…"
              className="max-h-24 min-h-[38px] flex-1 resize-none rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-red-400"
            />
            {busy ? (
              <button onClick={() => abortRef.current?.abort()} title="Stop" className="rounded-xl bg-slate-200 p-2.5 text-slate-700 hover:bg-slate-300"><Square size={16} /></button>
            ) : (
              <button onClick={() => send()} disabled={!input.trim()} title="Send" className="rounded-xl bg-red-600 p-2.5 text-white hover:bg-red-700 disabled:opacity-40"><Send size={16} /></button>
            )}
          </div>
        </div>
      )}

      <button
        onClick={() => setOpen((o) => !o)}
        title={open ? "Close assistant" : "Ask Master AI"}
        className="ml-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-white shadow-xl transition hover:scale-105 hover:bg-red-700"
      >
        {open ? <X size={24} /> : <MessageCircle size={26} />}
      </button>
    </div>
  );
}
