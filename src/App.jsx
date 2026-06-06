import React, { useEffect, useMemo, useRef, useState } from "react";
import logo1 from "./assets/logo.png";

/** Google Form config */
//const GOOGLE_FORM_ACTION =
  // was: https://docs.google.com/forms/u/0/d/e/.../formResponse
/** Google Form action (POST here) */
const GOOGLE_FORM_ACTION =
  "https://docs.google.com/forms/u/0/d/e/1FAIpQLSduHX9Ntp7Zv4pL9vrdRb6VqeLJ5jqM0s-SRc1g8wdpgE-VDg/formResponse";

/** Field → entry.<id> map for THIS form */
const ENTRY_MAP = {
  // you DO have a "Sample Product ID" question in this form:
  sampleId:   "entry.84974132",

  productName:"entry.2069403667",
  height1:    "entry.620896605",
  height2:    "entry.994214382",
  height3:    "entry.1669081345",
  width:      "entry.1216678047",
  depth:      "entry.312949494",
  thickness1: "entry.627428170",   // send a number (e.g. 1–5) if this is a scale
  thickness2: "entry.128680603",
  thin1:      "entry.864965056",
  thin2:      "entry.955021147",
  remark:     "entry.1588854022",
};


const FIELD_ORDER = [
  "sampleId",
  "productName",
  "height1",
  "height2",
  "height3",
  "width",
  "depth",
  "thickness1",
  "thickness2",
  "thin1",
  "thin2",
  "remark",
];

const FIELD_LABEL = {
  sampleId: "Sample Product ID",
  productName: "Product Name",
  height1: "Height 1 (H1)",
  height2: "Height 2 (H2)",
  height3: "Height 3 (H3)",
  width: "Width",
  depth: "Depth",
  thickness1: "Thickness 1",
  thickness2: "Thickness 2",
  thin1: "Thin 1",
  thin2: "Thin 2",
  remark: "Remark",
};

/* ── utils ─────────────────────────────────────────────── */
const pad = (n) => (n < 10 ? `0${n}` : `${n}`);
const prettyTime = (d) =>
  `${d.toLocaleDateString()} ${d.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })}`;

function genSampleId(prefix = "MP") {
  const d = new Date();
  const y = d.getFullYear();
  const m = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hh = pad(d.getHours());
  const mm = pad(d.getMinutes());
  const ss = pad(d.getSeconds());
  let rand = "";
  try {
    rand = Array.from(crypto.getRandomValues(new Uint32Array(1)))[0]
      .toString(36)
      .toUpperCase()
      .slice(-4);
  } catch {
    rand = Math.random().toString(36).toUpperCase().slice(-4);
  }
  return `${prefix}-${y}${m}${day}-${hh}${mm}${ss}-${rand}`;
}

/* Minimal IndexedDB queue */
const idbOpen = () =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open("data-entry-queue", 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("queue")) {
        db.createObjectStore("queue", { keyPath: "id", autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
const idbAdd = async (payload) => {
  const db = await idbOpen();
  return new Promise((res, rej) => {
    const tx = db.transaction("queue", "readwrite");
    tx.objectStore("queue").add({ created: Date.now(), payload });
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
};
const idbGetAll = async () => {
  const db = await idbOpen();
  return new Promise((res, rej) => {
    const tx = db.transaction("queue", "readonly");
    const req = tx.objectStore("queue").getAll();
    req.onsuccess = () => res(req.result || []);
    req.onerror = () => rej(req.error);
  });
};
const idbDelete = async (id) => {
  const db = await idbOpen();
  return new Promise((res, rej) => {
    const tx = db.transaction("queue", "readwrite");
    tx.objectStore("queue").delete(id);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
};

/* ── timer hook ────────────────────────────────────────── */
function useTimer(startOnMount = true) {
  const [startAt, setStartAt] = useState(startOnMount ? new Date() : null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!startAt) return;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [startAt]);
  const elapsed = useMemo(() => {
    if (!startAt) return "00:00:00";
    const diff = Math.max(0, Math.floor((Date.now() - startAt.getTime()) / 1000));
    const h = Math.floor(diff / 3600);
    const m = Math.floor((diff % 3600) / 60);
    const s = diff % 60;
    return `${pad(h)}:${pad(m)}:${pad(s)}`;
  }, [tick, startAt]);
  return { startAt, setStartAt, elapsed };
}

/* ── keypad ────────────────────────────────────────────── */
function KeyPad({
  isDark,
  mode,            // "num" | "alpha"
  alphaUpper,      // true -> CAPS
  alphaSymbols,    // true -> show symbols pad
  onToggleCase,
  onToggleSymbols,
  onKey,
  onBackspace,
  onSpace,
  //onDash,
  onNext,
}) {
  const holdFocus = (e) => e.preventDefault();

  const keyBtn = [
    "py-3 rounded-2xl shadow border text-lg hover:shadow-md active:scale-[0.98] select-none",
    isDark
      ? "bg-slate-800 text-slate-100 border-slate-700"
      : "bg-white text-slate-900 border-gray-300",
  ].join(" ");

  const BottomBar = ({ leftKey, leftLabel }) => (
    <div className="grid grid-cols-3 gap-2">
      <button type="button" onMouseDown={holdFocus} onClick={leftKey} className={keyBtn} title={leftLabel}>
        {leftLabel}
      </button>
      <button type="button" onMouseDown={holdFocus} onClick={onSpace} className={keyBtn}>
        Space
      </button>
      <button
        type="button"
        onMouseDown={holdFocus}
        onClick={onNext}
        className="py-3 rounded-2xl shadow border text-lg font-medium bg-blue-600 text-white hover:shadow-md active:scale-[0.98]"
        title="Next field (Tab/Enter)"
      >
        ↵ Next
      </button>
    </div>
  );

  if (mode === "num") {
    const keys = ["7", "8", "9", "4", "5", "6", "1", "2", "3", "0", ".", "-"];
    return (
      <div className="flex flex-col gap-2 w-full max-w-xs">
        <div className="grid grid-cols-3 gap-2">
          <button type="button" onMouseDown={holdFocus} onClick={onBackspace} className={keyBtn} title="Backspace">
            ⌫
          </button>
          <div />
          <div />
        </div>
        {[0, 3, 6].map((start) => (
          <div key={start} className="grid grid-cols-3 gap-2">
            {keys.slice(start, start + 3).map((k) => (
              <button key={k} type="button" onMouseDown={holdFocus} onClick={() => onKey(k)} className={keyBtn}>
                {k}
              </button>
            ))}
          </div>
        ))}
        <div className="grid grid-cols-3 gap-2">
          {keys.slice(9, 12).map((k) => (
            <button key={k} type="button" onMouseDown={holdFocus} onClick={() => onKey(k)} className={keyBtn}>
              {k}
            </button>
          ))}
          <button type="button" onMouseDown={holdFocus} onClick={onBackspace} className={keyBtn}>
            ⌫ Backspace
          </button>
        </div>
        <BottomBar leftKey={onToggleSymbols} leftLabel="?123" />
      </div>
    );
  }

  // alpha mode
  if (alphaSymbols) {
    const row1 = "1234567890".split("");
    const row2 = ["@", "#", "$", "_", "&", "-", "+", "(", ")", "/"];
    const row3 = ["*", '"', "'", ";", ":", "!", "?", ".", ","];

    return (
      <div className="flex flex-col gap-2 w-full max-w-md">
        <div className="grid grid-cols-3 gap-2">
          <button type="button" onMouseDown={holdFocus} onClick={() => onToggleSymbols()} className={keyBtn}>
            ABC
          </button>
          <div />
          <button type="button" onMouseDown={holdFocus} onClick={onBackspace} className={keyBtn}>
            ⌫
          </button>
        </div>

        {[row1, row2, row3].map((row, i) => (
          <div key={i} className="grid grid-cols-10 gap-2">
            {row.map((k) => (
              <button key={k} type="button" onMouseDown={holdFocus} onClick={() => onKey(k)} className={keyBtn}>
                {k}
              </button>
            ))}
          </div>
        ))}

        <BottomBar leftKey={onToggleSymbols} leftLabel="ABC" />
      </div>
    );
  }

  const rows = [
    "QWERTYUIOP".split(""),
    "ASDFGHJKL".split(""),
    ["Z", "X", "C", "V", "B", "N", "M"],
  ];
  const toCase = (ch) => (alphaUpper ? ch.toUpperCase() : ch.toLowerCase());
  const shiftLabel = alphaUpper ? "⇪ Caps" : "↑ Shift";

  return (
    <div className="flex flex-col gap-2 w-full max-w-md">
      <div className="grid grid-cols-3 gap-2">
        <button type="button" onMouseDown={holdFocus} onClick={onToggleCase} className={keyBtn}>
          {shiftLabel}
        </button>
        <div />
        <button type="button" onMouseDown={holdFocus} onClick={onBackspace} className={keyBtn}>
          ⌫
        </button>
      </div>

      {rows.map((row, i) => (
        <div key={i} className="grid grid-cols-10 gap-2">
          {row.map((k) => (
            <button
              key={k}
              type="button"
              onMouseDown={holdFocus}
              onClick={() => onKey(toCase(k))}
              className={keyBtn}
            >
              {toCase(k)}
            </button>
          ))}
        </div>
      ))}

      <BottomBar leftKey={onToggleSymbols} leftLabel="?123" />
    </div>
  );
}

/* ── Modal (inline) ───────────────────────────────────── */
function Modal({ open, onClose, title, children, actions }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative z-10 w-full sm:max-w-2xl sm:rounded-2xl sm:shadow-lg sm:border bg-white p-4 sm:p-6 dark:bg-slate-900 dark:border-slate-700">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
          <button onClick={onClose} className="text-sm text-gray-500 dark:text-slate-400">✕</button>
        </div>
        <div className="max-h-[70vh] overflow-auto">{children}</div>
        {actions && <div className="mt-4 flex gap-2 justify-end">{actions}</div>}
      </div>
    </div>
  );
}

/* ── app ───────────────────────────────────────────────── */
export default function App() {
  const { startAt, setStartAt, elapsed } = useTimer(true);
  const [padMode, setPadMode] = useState("num");          // "num" | "alpha"
  const [alphaUpper, setAlphaUpper] = useState(true);     // caps state
  const [alphaSymbols, setAlphaSymbols] = useState(false);// ?123 state
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);

  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem("theme");
    return saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  const [history, setHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("entry-history") || "[]");
    } catch {
      return [];
    }
  });

  // draft restore with auto Sample ID
  const [form, setForm] = useState(() => {
    const saved = localStorage.getItem("data-entry-form");
    const base = {
      sampleId: genSampleId(),
      productName: "",
      height1: "",
      height2: "",
      height3: "",
      width: "",
      depth: "",
      thickness1: "",
      thickness2: "",
      thin1: "",
      thin2: "",
      remark: "",
    };
    if (!saved) return base;
    try {
      const parsed = JSON.parse(saved);
      return { sampleId: parsed.sampleId || genSampleId(), ...parsed };
    } catch {
      return base;
    }
  });

  const [queueCount, setQueueCount] = useState(0);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  const activeFieldRef = useRef(null);
  const inputsRef = useRef({});

  /* autosave draft */
  useEffect(() => {
    const id = setInterval(() => {
      localStorage.setItem("data-entry-form", JSON.stringify(form));
    }, 1000);
    return () => clearInterval(id);
  }, [form]);

  /* dark mode class */
  useEffect(() => {
    const root = document.documentElement;
    if (dark) root.classList.add("dark");
    else root.classList.remove("dark");
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);

  /* keyboard shortcuts */
  useEffect(() => {
    const handler = (e) => {
      if (!e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "n") {
        e.preventDefault();
        focusNextField();
      } else if (k === "s") {
        e.preventDefault();
        setReviewOpen(true);
      } else if (k === "c") {
        e.preventDefault();
        clearForm();
      } else if (k === "1") {
        e.preventDefault();
        setPadMode("num"); setAlphaSymbols(false);
      } else if (k === "2") {
        e.preventDefault();
        setPadMode("alpha");
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  /* queue count on mount */
  const refreshQueueCount = async () => {
    try {
      const all = await idbGetAll();
      setQueueCount(all.length);
    } catch (err) {
      console.debug("[queue] refreshQueueCount failed:", err);
    }
  };
  useEffect(() => {
    refreshQueueCount();
  }, []);

  /* flush queued when online */
  useEffect(() => {
    const flush = async () => {
      const items = await idbGetAll();
      if (!items.length) return;
      for (const item of items) {
        try {
          const fd = new FormData();
          Object.entries(item.payload).forEach(([k, v]) => fd.append(k, v));
          await fetch(GOOGLE_FORM_ACTION, { method: "POST", mode: "no-cors", body: fd });
          await idbDelete(item.id);
        } catch { /* keep for next time */ }
      }
      refreshQueueCount();
      if (navigator.onLine && items.length) {
        showToast("success", `Synced ${items.length} queued entr${items.length > 1 ? "ies" : "y"}.`);
      }
    };
    const go = () => flush();
    window.addEventListener("online", go);
    go();
    return () => window.removeEventListener("online", go);
  }, []);

  const showToast = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const setActiveEl = (el) => (activeFieldRef.current = el);

  const typeToActive = (s) => {
    const el = activeFieldRef.current;
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const next = el.value.slice(0, start) + s + el.value.slice(end);
    el.value = next;
    const caret = start + s.length;
    el.setSelectionRange(caret, caret);
    setForm((f) => ({ ...f, [el.name]: next }));
    el.focus();
  };

  const backspaceActive = () => {
    const el = activeFieldRef.current;
    if (!el) return;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const value = el.value;
    let next = value;
    let cursor = start;
    if (start !== end) { next = value.slice(0, start) + value.slice(end); cursor = start; }
    else if (start > 0) { next = value.slice(0, start - 1) + value.slice(end); cursor = start - 1; }
    el.value = next;
    el.setSelectionRange(cursor, cursor);
    setForm((f) => ({ ...f, [el.name]: next }));
    el.focus();
  };

  const focusNextField = () => {
    const current = activeFieldRef.current?.name;
    const idx = FIELD_ORDER.indexOf(current);
    const nextName = FIELD_ORDER[(idx + 1 + FIELD_ORDER.length) % FIELD_ORDER.length];
    const nextEl = inputsRef.current[nextName] || document.querySelector(`[name="${nextName}"]`);
    if (nextEl) {
      nextEl.focus();
      const len = nextEl.value?.length ?? 0;
      nextEl.setSelectionRange(len, len);
      activeFieldRef.current = nextEl;
    }
  };
  const focusPrevField = () => {
    const current = activeFieldRef.current?.name;
    const idx = FIELD_ORDER.indexOf(current);
    const prevName = FIELD_ORDER[(idx - 1 + FIELD_ORDER.length) % FIELD_ORDER.length];
    const prevEl = inputsRef.current[prevName] || document.querySelector(`[name="${prevName}"]`);
    if (prevEl) {
      prevEl.focus();
      const len = prevEl.value?.length ?? 0;
      prevEl.setSelectionRange(len, len);
      activeFieldRef.current = prevEl;
    }
  };

  const interceptEnter = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (e.shiftKey) focusPrevField();
      else focusNextField();
    }
  };

  const clearForm = () => {
    setForm({
      sampleId: genSampleId(),
      productName: "",
      height1: "",
      height2: "",
      height3: "",
      width: "",
      depth: "",
      thickness1: "",
      thickness2: "",
      thin1: "",
      thin2: "",
      remark: "",
    });
    setStartAt(new Date());
    setTimeout(() => {
      inputsRef.current.productName?.focus();
      activeFieldRef.current = inputsRef.current.productName || null;
    }, 10);
  };

  const submitToGoogle = async (values, { queueIfOffline = true } = {}) => {
    // If no dedicated form field for Sample ID, append to remark so it is not lost
    const remarkWithId = ENTRY_MAP.sampleId
      ? values.remark
      : (values.remark ? `${values.remark}\n` : "") + `SampleID: ${values.sampleId}`;

    const payload = {
      ...(ENTRY_MAP.sampleId ? { [ENTRY_MAP.sampleId]: values.sampleId } : {}),
      [ENTRY_MAP.productName]: values.productName,
      [ENTRY_MAP.height1]: values.height1,
      [ENTRY_MAP.height2]: values.height2,
      [ENTRY_MAP.height3]: values.height3,
      [ENTRY_MAP.width]: values.width,
      [ENTRY_MAP.depth]: values.depth,
      [ENTRY_MAP.thickness1]: values.thickness1,
      [ENTRY_MAP.thickness2]: values.thickness2,
      [ENTRY_MAP.thin1]: values.thin1,
      [ENTRY_MAP.thin2]: values.thin2,
      [ENTRY_MAP.remark]: remarkWithId,
    };

    if (queueIfOffline && !navigator.onLine) {
      await idbAdd(payload);
      await refreshQueueCount();
      showToast("info", "You are offline. Entry queued and will auto-sync.");
      return { queued: true };
    }

    try {
      const fd = new FormData();
      Object.entries(payload).forEach(([k, v]) => fd.append(k, v ?? ""));
      await fetch(GOOGLE_FORM_ACTION, { method: "POST", mode: "no-cors", body: fd });
      return { ok: true };
    } catch (e) {
      if (queueIfOffline) {
        await idbAdd(payload);
        await refreshQueueCount();
        showToast("info", "Network error. Entry queued and will auto-sync.");
        return { queued: true };
      }
      throw e;
    }
  };

  const actuallySubmit = async () => {
    if (!form.productName.trim()) {
      showToast("error", "Enter a Product Name before submitting.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await submitToGoogle(form, { queueIfOffline: true });

      const h = [{ at: Date.now(), ...form }, ...history].slice(0, 5);
      setHistory(h);
      localStorage.setItem("entry-history", JSON.stringify(h));

      if (res.queued) showToast("info", "Saved to queue. Will submit when online.");
      else showToast("success", "Submitted to Google Form.");

      clearForm();
      localStorage.removeItem("data-entry-form");
      setReviewOpen(false);
    } catch (err) {
      console.error(err);
      showToast("error", "Submit failed. See console.");
    } finally {
      setSubmitting(false);
    }
  };

  /* ── Input (theme-aware) ─────────────────────────────── */
  const Input = ({ isDark, label, name, type = "text", placeholder = "", area = false, readOnly = false }) => {
    const sharedProps = {
      name,
      value: form[name],
      onChange: (e) => setForm((f) => ({ ...f, [name]: e.target.value })),
      onFocus: (e) => setActiveEl(e.currentTarget),
      onKeyDown: interceptEnter,
      ref: (el) => {
        if (el) inputsRef.current[name] = el;
      },
      autoComplete: "off",
      readOnly,
      className: [
        "rounded-2xl border px-3 py-2 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-200 w-full",
        readOnly ? "cursor-default select-text" : "",
        isDark
          ? "bg-slate-900 text-slate-100 placeholder:text-slate-400 border-slate-700"
          : "bg-white text-slate-900 placeholder:text-gray-400 border-gray-300",
      ].join(" "),
      placeholder,
    };

    return (
      <label className="flex flex-col gap-1">
        <span className={isDark ? "text-sm font-medium text-slate-200" : "text-sm font-medium text-gray-700"}>
          {label}
        </span>
        {area ? <textarea {...sharedProps} rows={3} /> : <input type={type} {...sharedProps} />}
      </label>
    );
  };

  /* ========= SHARE / QR ========= */
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const getDefaultShareUrl = () => {
    const href = window.location.href;
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return localStorage.getItem("public-share-url") || href;
    }
    return href;
  };
  const [shareUrl, setShareUrl] = useState(getDefaultShareUrl());
  const [qrSrc, setQrSrc] = useState(
    () => `https://chart.googleapis.com/chart?cht=qr&chs=256x256&chl=${encodeURIComponent(getDefaultShareUrl())}`
  );
  const onQrError = () => {
    // fallback provider if Google Charts is blocked
    setQrSrc(`https://api.qrserver.com/v1/create-qr-code/?size=256x256&data=${encodeURIComponent(shareUrl)}`);
  };
  const copyToClipboard = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast("success", "Link copied");
    } catch {
      // fallback
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      showToast(ok ? "success" : "error", ok ? "Link copied" : "Copy failed");
    }
  };
  const shareThis = async () => {
    if (navigator.share && isMobile) {
      try {
        await navigator.share({ title: "Data Entry Dashboard", url: shareUrl });
        return;
      } catch (err) {
        if (err?.name === "AbortError") return;
      }
    }
    setQrOpen(true);
  };
  useEffect(() => {
    setQrSrc(`https://chart.googleapis.com/chart?cht=qr&chs=256x256&chl=${encodeURIComponent(shareUrl)}`);
  }, [shareUrl]);

  const [reachable, setReachable] = useState(null);
  const probeReachability = async () => {
    showToast("info", "Checking reachability…");
    try {
      await fetch(shareUrl, { mode: "no-cors", cache: "no-store" });
      setReachable(true);
      showToast("success", "LAN looks reachable");
    } catch {
      setReachable(false);
      showToast("error", "Device may not reach this URL");
    }
  };
  useEffect(() => {
    probeReachability();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shareUrl]);
  /* =========================================== */

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-white to-gray-50 dark:from-slate-950 dark:to-slate-900">
      {/* Top bar */}
      <div className="sticky top-0 z-20 backdrop-blur bg-white/80 border-b dark:bg-slate-900/80 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="text-xs uppercase tracking-[0.18em] text-gray-500 dark:text-slate-400">TIMER</div>
            <div className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">{elapsed}</div>
            <div className="text-gray-500 dark:text-slate-400 text-sm hidden md:block">Started: {startAt ? prettyTime(startAt) : "—"}</div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setDark((d) => !d)}
              className="hidden sm:inline-flex text-xs px-3 py-1.5 rounded-xl border shadow-sm bg-white text-slate-800 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700"
              title="Toggle dark mode"
            >
              {dark ? "🌙 Dark" : "☀️ Light"}
            </button>
            <button
              onClick={shareThis}
              className="text-xs px-3 py-1.5 rounded-xl border shadow-sm bg-white text-slate-800 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700"
              title="Share / QR"
            >
              Share / QR
            </button>
            <img alt="Logo" src={logo1} className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg" />
            <div className="text-sm text-gray-700 dark:text-slate-200">Moti Packaging Pvt Ltd.</div>
          </div>
        </div>

        {(queueCount > 0 || !navigator.onLine) && (
          <div className="bg-amber-50 text-amber-800 text-sm py-2 border-t border-amber-200 dark:bg-amber-900/20 dark:text-amber-200 dark:border-amber-800">
            <div className="max-w-6xl mx-auto px-3 sm:px-4 flex justify-between">
              <div>
                {!navigator.onLine ? "Offline — entries will be queued." : "Online"}
                {queueCount > 0 && ` • ${queueCount} queued entr${queueCount > 1 ? "ies" : "y"}`}
              </div>
              <button className="underline" onClick={() => window.dispatchEvent(new Event("online"))}>
                Retry now
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Content */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setReviewOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.preventDefault();
        }}
        className="max-w-6xl mx-auto px-3 sm:px-4 py-6"
      >
        {/* Mobile-first: show FORM first, keypad below */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(280px,360px),1fr] gap-6">
          {/* Form (mobile: first) */}
          <div className="order-1 lg:order-2">
            <div className="p-4 rounded-3xl border shadow-sm bg-white dark:bg-slate-900 dark:border-slate-800">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input isDark={dark} label="Sample Product ID" name="sampleId" readOnly />
                <Input isDark={dark} label="Product Name" name="productName" placeholder="Enter product name" />
                <div className="md:col-span-2 grid grid-cols-3 gap-4">
                  <Input isDark={dark} label="Height 1 (H1)" name="height1" placeholder="e.g., 8" />
                  <Input isDark={dark} label="Height 2 (H2)" name="height2" placeholder="e.g., 7" />
                  <Input isDark={dark} label="Height 3 (H3)" name="height3" placeholder="e.g., 6" />
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                <Input isDark={dark} label="Width" name="width" placeholder="mm" />
                <Input isDark={dark} label="Depth" name="depth" placeholder="mm" />
                <div className="grid grid-cols-2 gap-4">
                  <Input isDark={dark} label="Thickness 1" name="thickness1" placeholder="1–5" />
                  <Input isDark={dark} label="Thickness 2" name="thickness2" placeholder="mm" />
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="grid grid-cols-2 gap-4">
                  <Input isDark={dark} label="Thin 1" name="thin1" placeholder="mm" />
                  <Input isDark={dark} label="Thin 2" name="thin2" placeholder="mm" />
                </div>
                <div className="md:col-span-2">
                  <Input isDark={dark} label="Remark" name="remark" placeholder="Any notes / remarks" area />
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between gap-4 flex-wrap">
                <div className="text-sm text-gray-600 dark:text-slate-400">
                  Submit will include the Google Form <span className="font-medium">Timestamp</span>.
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={clearForm}
                    className="px-4 py-3 rounded-2xl shadow border bg-white text-slate-900 border-gray-300 hover:shadow-md active:scale-[0.99] dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700"
                    title="Alt+C"
                  >
                    Clear
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-3 rounded-2xl shadow border bg-blue-600 text-white hover:shadow-md active:scale-[0.99] disabled:opacity-60"
                    title="Alt+S"
                  >
                    {submitting ? "Submitting…" : "Review & Submit"}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Keypad + History (mobile: second) */}
          <div className="order-2 lg:order-1">
            <div className="p-4 rounded-3xl border shadow-sm bg-white dark:bg-slate-900 dark:border-slate-800">
              <div className="flex items-center justify-between mb-4">
                <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">Input Pad</div>
                <div className="flex items-center gap-2 text-sm">
                  <span className={padMode === "num" ? "font-semibold" : "text-gray-500 dark:text-slate-400"}>
                    NumPad
                  </span>
                  <button
                    type="button"
                    onClick={() => { setPadMode((m) => (m === "num" ? "alpha" : "num")); setAlphaSymbols(false); }}
                    className="relative inline-flex h-7 w-14 items-center rounded-full border shadow-inner bg-gray-100 dark:bg-slate-800 dark:border-slate-700"
                    title="Toggle Num ↔ Alpha (Alt+1/2)"
                  >
                    <span
                      className={`absolute h-6 w-6 rounded-full bg-white shadow transition-all ${
                        padMode === "num" ? "left-1" : "left-7"
                      }`}
                    />
                  </button>
                  <span className={padMode === "alpha" ? "font-semibold" : "text-gray-500 dark:text-slate-400"}>
                    AlphaPad
                  </span>
                </div>
              </div>

              <div className="text-xs text-gray-500 mb-3 dark:text-slate-400">
                Tip: tap any field on the right, then use the pad.
              </div>

              <KeyPad
                isDark={dark}
                mode={padMode}
                alphaUpper={alphaUpper}
                alphaSymbols={alphaSymbols}
                onToggleCase={() => setAlphaUpper((v) => !v)}
                onToggleSymbols={() => setAlphaSymbols((v) => !v)}
                onKey={(ch) => typeToActive(ch)}
                onBackspace={backspaceActive}
                onSpace={() => typeToActive(" ")}
                onDash={() => typeToActive("-")}
                onNext={focusNextField}
              />
            </div>

            <div className="mt-4 p-4 rounded-3xl border shadow-sm bg-white dark:bg-slate-900 dark:border-slate-800">
              <div className="flex items-center justify-between mb-2">
                <div className="font-semibold text-slate-900 dark:text-slate-100">Recent submissions (local)</div>
                <button
                  type="button"
                  className="text-xs underline text-slate-900 dark:text-slate-200"
                  onClick={() => {
                    localStorage.removeItem("entry-history");
                    setHistory([]);
                    showToast("success", "History cleared");
                  }}
                >
                  Clear
                </button>
              </div>
              {history.length === 0 ? (
                <div className="text-sm text-gray-500 dark:text-slate-400">No submissions yet.</div>
              ) : (
                <ul className="space-y-2 text-sm">
                  {history.map((h, i) => (
                    <li key={i} className="rounded-xl border p-2 dark:border-slate-700">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {h.productName || "(no name)"} <span className="text-xs text-gray-500 dark:text-slate-400">• {h.sampleId}</span>
                      </div>
                      <div className="text-gray-600 dark:text-slate-300">
                        H1:{h.height1} • H2:{h.height2} • H3:{h.height3} • W:{h.width} • D:{h.depth}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-slate-400">{prettyTime(new Date(h.at))}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* Mobile sticky submit bar */}
        <div className="lg:hidden fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur border-t p-3 pb-[env(safe-area-inset-bottom)] dark:bg-slate-900/95 dark:border-slate-800">
          <div className="max-w-6xl mx-auto flex gap-2">
            <button
              type="button"
              onClick={clearForm}
              className="flex-1 py-3 rounded-2xl border shadow bg-white text-slate-900 border-gray-300 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700"
            >
              Clear
            </button>
            <button type="submit" disabled={submitting} className="flex-1 py-3 rounded-2xl shadow border bg-blue-600 text-white disabled:opacity-60">
              {submitting ? "Submitting…" : "Review & Submit"}
            </button>
          </div>
        </div>
      </form>

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 left-1/2 -translate-x-1/2 rounded-2xl px-4 py-3 text-sm border shadow-lg ${
            toast.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-900/20 dark:border-emerald-800 dark:text-emerald-200"
              : toast.type === "error"
              ? "bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-900/20 dark:border-rose-800 dark:text-rose-200"
              : "bg-white border-gray-200 text-gray-800 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-200"
          }`}
          role="status"
          aria-live="polite"
        >
          {toast.text}
        </div>
      )}

      {/* Review Modal */}
      <Modal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        title="Review your entry"
        actions={[
          <button
            key="cancel"
            onClick={() => setReviewOpen(false)}
            className="px-4 py-2 rounded-xl border bg-white text-slate-900 border-gray-300 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700"
          >
            Cancel
          </button>,
          <button key="submit" onClick={actuallySubmit} disabled={submitting} className="px-4 py-2 rounded-xl bg-blue-600 text-white disabled:opacity-60">
            {submitting ? "Submitting…" : "Confirm submit"}
          </button>,
        ]}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {FIELD_ORDER.map((name) => (
            <div key={name} className="rounded-xl border p-3 text-sm dark:border-slate-700">
              <div className="text-gray-600 dark:text-slate-400">{FIELD_LABEL[name]}</div>
              <div className="font-medium break-words text-slate-900 dark:text-slate-100">{String(form[name] || "—")}</div>
            </div>
          ))}
        </div>
        <div className="mt-4 text-xs text-gray-600 dark:text-slate-400">Started: {startAt ? prettyTime(startAt) : "—"}</div>
      </Modal>

      {/* Share / QR Modal */}
      <Modal open={qrOpen} onClose={() => setQrOpen(false)} title="Open on your phone">
        <div className="flex flex-col items-center gap-3 w-full">
          <div className="w-full">
            <label className="text-xs text-gray-600 dark:text-slate-400">Link to encode in QR</label>
            <input
              className="mt-1 w-full rounded-xl border px-3 py-2 text-slate-900 placeholder-slate-400 bg-white border-gray-300 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:placeholder-slate-500"
              value={shareUrl}
              onChange={(e) => setShareUrl(e.target.value)}
              placeholder="http://192.168.X.X:5173 or your deployed URL"
            />
            {(window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") && (
              <div className="mt-1 text-xs text-amber-600 dark:text-amber-300">
                Phones can’t open <code>localhost</code>. Use a LAN IP / deployed URL above or run Vite with <code>--host</code>.
              </div>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                className="px-3 py-1.5 rounded-lg border text-slate-900 border-gray-300 dark:text-slate-100 dark:border-slate-700"
                onClick={() => { localStorage.setItem("public-share-url", shareUrl); showToast("success", "Default link saved"); }}
              >
                Save as default
              </button>
              <button
                type="button"
                className="px-3 py-1.5 rounded-lg border text-slate-900 border-gray-300 dark:text-slate-100 dark:border-slate-700"
                onClick={() => copyToClipboard(shareUrl)}
              >
                Copy link
              </button>
              <button
                type="button"
                className="px-3 py-1.5 rounded-lg border bg-white text-slate-900 border-gray-300 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700"
                onClick={() => {
                  const win = window.open(shareUrl, "_blank", "noopener,noreferrer");
                  if (!win) window.location.href = shareUrl;
                  showToast("info", "Opening link…");
                }}
              >
                Open link
              </button>
              <button
                type="button"
                className="px-3 py-1.5 rounded-lg border text-slate-900 border-gray-300 dark:text-slate-100 dark:border-slate-700"
                onClick={probeReachability}
              >
                Re-check
              </button>
              {reachable !== null && (
                <span className={`text-xs px-2 py-1 rounded ${reachable ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-200" : "bg-rose-50 text-rose-700 dark:bg-rose-900/20 dark:text-rose-200"}`}>
                  {reachable ? "LAN looks reachable" : "Device may not reach this URL"}
                </span>
              )}
            </div>
          </div>

          <img alt="QR code" className="w-56 h-56" src={qrSrc} onError={onQrError} />
          {/* Always readable in both themes */}
          <div className="text-sm break-all text-center px-2 py-1 rounded bg-white text-black dark:bg-white dark:text-black">
            {shareUrl}
          </div>
        </div>
      </Modal>

      {/* Footer */}
      <div className="text-center text-xs text-gray-500 dark:text-slate-400 py-16">
        © {new Date().getFullYear()} Moti packaging Industries Pvt. Ltd — All rights reserved
      </div>
    </div>
  );
}
