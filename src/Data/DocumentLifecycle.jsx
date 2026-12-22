import React, { useEffect, useState } from "react";
import { IoIosArrowForward, IoIosArrowBack } from "react-icons/io";
import { API_HOST } from "../API/apiConfig";
import apiClient from "../API/apiClient";
import Popup from "../Components/Popup";
import AutoTranslate from "../i18n/AutoTranslate";

// Document Lifecycle
//  Page 1: table of documents (ADMIN: all | BRANCH ADMIN: own branch | DEPARTMENT ADMIN: own department | USER: own documents)
//          with "Where is it now?" column, live search and the same pagination as the other pages.
//  Page 2: (Lifecycle button) the story of ONE document in plain words:
//          what it is, where it is now, what the user can do, its journey, how long it is kept,
//          its files and everything that happened to it.

// ------------------------------------------------------------------ constants

// color = main colour, bg = light colour, meaning = what the place means, can = what the user can do
const WHERE = {
  ACTIVE: {
    icon: "📁", label: "Active storage", color: "#15803d", bg: "#dcfce7",
    meaning: "The file is safe on the main server and ready to use.",
    can: "You can view, download or edit it.",
  },
  PENDING: {
    icon: "⏳", label: "Waiting for approval", color: "#b45309", bg: "#fef3c7",
    meaning: "The file is uploaded, but nobody has approved it yet.",
    can: "Ask the approver to review it in Pending Documents.",
  },
  REJECTED: {
    icon: "⛔", label: "Rejected", color: "#b91c1c", bg: "#fee2e2",
    meaning: "The approver rejected this file.",
    can: "Correct the file and upload it again.",
  },
  RESTORED: {
    icon: "♻️", label: "Restored from tape", color: "#0f766e", bg: "#ccfbf1",
    meaning: "The file was on a tape and has been brought back to the server.",
    can: "You can view and download it.",
  },
  ARCHIVE: {
    icon: "🗄️", label: "In archive", color: "#6d28d9", bg: "#ede9fe",
    meaning: "The archive job moved the file to the archive folder to save space.",
    can: "You can still open it from the archive.",
  },
  TAPE: {
    icon: "📼", label: "On LTO tape", color: "#9a3412", bg: "#ffedd5",
    meaning: "The file is stored on a tape cartridge, not on the server.",
    can: "Press Restore on the file first, then you can open it.",
  },
  TRASH: {
    icon: "🗑️", label: "In trash", color: "#4b5563", bg: "#e5e7eb",
    meaning: "Someone moved it to trash. It is hidden, not deleted.",
    can: "Open the Trash page and restore it.",
  },
  BIN: {
    icon: "📦", label: "In disposal bin", color: "#b91c1c", bg: "#fee2e2",
    meaning: "The keeping period ended and the admin disposed it. The files wait in a safe bin before final deletion.",
    can: "Only the System Admin can undo this, before the date shown.",
  },
  DELETED: {
    icon: "❌", label: "Deleted for good", color: "#7f1d1d", bg: "#fecaca",
    meaning: "The files were deleted for good after disposal.",
    can: "Nothing. This cannot be undone.",
  },
  MIXED: {
    icon: "🔀", label: "In several places", color: "#1d4ed8", bg: "#dbeafe",
    meaning: "This document has more than one file and they are in different places.",
    can: "See the file list below for each file.",
  },
  NOFILE: {
    icon: "📄", label: "No file attached", color: "#4b5563", bg: "#e5e7eb",
    meaning: "The record exists, but there is no file under it.",
    can: "Upload a file to this record.",
  },
};
const whereOf = (code) => WHERE[code] || WHERE.ACTIVE;

const STAGES = [
  { key: "Capture",  icon: "📥", title: "Uploaded", help: "Document is created" },
  { key: "Review",   icon: "✅", title: "Approval", help: "Approver checks it" },
  { key: "Use",      icon: "📂", title: "In use",   help: "Stored and used" },
  { key: "Archive",  icon: "📼", title: "Archived", help: "Moved to archive / tape" },
  { key: "Trash",    icon: "🗑️", title: "Trashed",  help: "Moved to trash" },
  { key: "Disposal", icon: "📦", title: "Disposed", help: "Disposal bin / deleted" },
];
// names shown on the history filter and tags (simple words)
const STAGE_LABEL = {
  Capture: "Upload", Review: "Approval", Use: "Changes", Archive: "Archive", Trash: "Trash", Disposal: "Disposal",
};
const STAGE_COLOR = {
  Capture: "#0369a1", Review: "#7c3aed", Use: "#0f766e",
  Archive: "#b45309", Trash: "#6b7280", Disposal: "#b91c1c",
};
const APPROVAL = {
  APPROVED: { label: "Approved", color: "#15803d", bg: "#dcfce7" },
  PENDING:  { label: "Pending",  color: "#b45309", bg: "#fef3c7" },
  REJECTED: { label: "Rejected", color: "#b91c1c", bg: "#fee2e2" },
};

const PAGE_SIZES = [5, 10, 15, 20];

// ------------------------------------------------------------------ small helpers

const btn = (bg, extra = {}) => ({
  background: bg, color: "#fff", border: "none", borderRadius: 6,
  padding: "8px 14px", cursor: "pointer", fontSize: 14, ...extra,
});

const parse = (s) => (s ? new Date(String(s).replace(" ", "T")) : null);
const fmtDate = (s) => {
  const d = parse(s);
  return d && !isNaN(d) ? d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "-";
};
const fmtTime = (s) => {
  const d = parse(s);
  return d && !isNaN(d) ? d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "";
};
const dayLabel = (s) => {
  const d = parse(s);
  if (!d || isNaN(d)) return "Unknown date";
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const x = new Date(d); x.setHours(0, 0, 0, 0);
  const diff = Math.round((t - x) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
};
const ago = (s) => {
  const d = parse(s);
  if (!d || isNaN(d)) return "";
  const m = Math.floor((Date.now() - d.getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hour${h > 1 ? "s" : ""} ago`;
  const days = Math.floor(h / 24);
  if (days < 30) return `${days} day${days > 1 ? "s" : ""} ago`;
  const mo = Math.floor(days / 30);
  if (mo < 12) return `${mo} month${mo > 1 ? "s" : ""} ago`;
  return `${Math.floor(mo / 12)} year(s) ago`;
};
const ageText = (s) => {
  const d = parse(s);
  if (!d || isNaN(d)) return "-";
  const days = Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
  if (days === 0) return "Created today";
  if (days < 30) return `${days} day(s) old`;
  if (days < 365) return `${Math.floor(days / 30)} month(s) old`;
  return `${(days / 365).toFixed(1)} year(s) old`;
};

// activity text from the audit log -> a sentence a normal user understands
const sentence = (e) => {
  const who = e.by || "Someone";
  const raw = e.activity || "";
  const a = raw.toLowerCase();
  const tail = raw.includes(" - ") ? raw.split(" - ").slice(1).join(" - ") : "";
  if (a.startsWith("approved file")) return `${who} approved the file ${raw.includes(":") ? raw.slice(raw.indexOf(":") + 1).trim() : ""}.`;
  if (a.startsWith("rejected file")) {
    const rest = raw.includes(":") ? raw.slice(raw.indexOf(":") + 1).trim() : "";
    const parts = rest.split(" - ");
    return `${who} rejected the file ${parts[0]}.${parts.length > 1 ? ` Reason: ${parts.slice(1).join(" - ")}` : ""}`;
  }
  if (a.startsWith("set file back to pending")) return `${who} set a file back to pending approval.`;
  if (a.startsWith("legal hold placed")) return `${who} placed a legal hold (case ${tail || "-"}). It cannot be disposed now.`;
  if (a.startsWith("legal hold released")) return `${who} released the legal hold (case ${tail || "-"}).`;
  if (a.includes("disposal undone")) return `${who} undid the disposal. The files are back in their folders.`;
  if (a.includes("disposal purged")) return `${who} deleted the disposal-bin copy for good.`;
  if (a.includes("disposal rejected")) return `${who} decided to keep this document (disposal rejected).`;
  if (a.includes("disposal reopened")) return `${who} sent it back to the disposal queue.`;
  if (a.includes("disposal failed")) return `Disposal was tried by ${who} but failed. Nothing was changed.`;
  if (a === "dispose") return `${who} disposed this document. Files moved to the disposal bin.`;
  if (a.includes("restore") && (a.includes("lto") || a.includes("tape"))) return `${who} restored the file from tape.`;
  if (a.includes("retriev")) return `${who} retrieved the file from the archive.`;
  if (a.includes("lto") || a.includes("archive")) return `${who}: ${raw} (archive step).`;
  if (a.includes("trash")) return `${who} moved this document to trash.`;
  if (a.includes("restore")) return `${who} restored this document from trash.`;
  if (a.includes("reject")) return `${who} rejected the document.`;
  if (a.includes("approve")) return `${who} approved the document.`;
  if (a.includes("upload")) return `${who} uploaded a file.`;
  if (a.includes("create")) return `${who} created the document record.`;
  if (a.includes("update") || a.includes("edit")) return `${who} edited the document.`;
  if (a.includes("paste") || a.includes("copy")) return `${who} copied / moved the document (${raw}).`;
  return `${who}: ${raw}${e.formName ? ` (${e.formName})` : ""}`;
};

const lab = { fontSize: 11, fontWeight: 700, color: "#6b7280", textTransform: "uppercase", letterSpacing: 0.5 };
const card = {
  background: "#fff", borderRadius: 16, padding: 18, marginBottom: 16,
  border: "1px solid #e8edf5", boxShadow: "0 2px 8px rgba(30,58,110,.07)", pageBreakInside: "avoid",
};

const pill = (code, extra = {}) => {
  const w = whereOf(code);
  return {
    display: "inline-flex", alignItems: "center", gap: 5, background: w.bg, color: w.color,
    borderRadius: 14, padding: "2px 10px", fontSize: 12, fontWeight: 600, whiteSpace: "nowrap", ...extra,
  };
};

// card heading: coloured icon + title + small help line
const Head = ({ icon, title, sub, color = "#2563eb" }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
    <span style={{
      width: 36, height: 36, borderRadius: 10, background: `${color}1a`, color, fontSize: 18,
      display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
    }}>{icon}</span>
    <div>
      <div style={{ fontWeight: 800, fontSize: 16, color: "#1e3a6e" }}>{title}</div>
      {sub && <div style={{ fontSize: 12, color: "#6b7280" }}>{sub}</div>}
    </div>
  </div>
);

// ------------------------------------------------------------------ component

const DocumentLifecycle = () => {
  // list
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [searchTerm, setSearchTerm] = useState("");
  const [debounced, setDebounced] = useState("");
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [popup, setPopup] = useState(null);

  // one document
  const [data, setData] = useState(null);      // timeline  { document, disposal, events }
  const [loc, setLoc] = useState(null);        // location  { where, files, retention ... }
  const [openingId, setOpeningId] = useState(null);
  const [stageFilter, setStageFilter] = useState("All");
  const [newestFirst, setNewestFirst] = useState(true);

  const showPopup = (message, type = "info") =>
    setPopup({ message, type, onClose: () => setPopup(null) });
  const errMsg = (e) => e?.response?.data?.message || e?.message || "Something went wrong";

  // live search (waits a little after typing)
  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(searchTerm.trim());
      setCurrentPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [searchTerm]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const res = await apiClient.get(`${API_HOST}/Disposal/documents`, {
          params: { q: debounced, page: currentPage - 1, size: itemsPerPage },
        });
        if (cancelled) return;
        setRows(Array.isArray(res.data?.content) ? res.data.content : []);
        setTotal(res.data?.total || 0);
      } catch (e) {
        if (!cancelled) showPopup(errMsg(e), "error");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [debounced, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(total / itemsPerPage);
  const getPageNumbers = () => {
    const maxPageNumbers = 5;
    const startPage = Math.floor((currentPage - 1) / maxPageNumbers) * maxPageNumbers + 1;
    const endPage = Math.min(startPage + maxPageNumbers - 1, totalPages);
    return Array.from({ length: Math.max(endPage - startPage + 1, 0) }, (_, i) => startPage + i);
  };

  const openLifecycle = async (id) => {
    try {
      setOpeningId(id);
      const [t, l] = await Promise.allSettled([
        apiClient.get(`${API_HOST}/Disposal/timeline/${id}`),
        apiClient.get(`${API_HOST}/Disposal/location/${id}`),
      ]);
      if (t.status === "rejected") throw t.reason;
      setLoc(l.status === "fulfilled" ? l.value.data : null);
      setStageFilter("All");
      setNewestFirst(true);
      setData(t.value.data);
    } catch (e) {
      showPopup(errMsg(e), "error");
    } finally {
      setOpeningId(null);
    }
  };

  const close = () => { setData(null); setLoc(null); };

  // ================================================================== STORY OF ONE DOCUMENT
  const renderStory = () => {
    const d = data.document || {};
    const disp = data.disposal;
    const events = data.events || [];
    const code = loc?.where || "ACTIVE";
    const w = whereOf(code);
    const owner = loc?.owner || loc?.createdBy || "someone";

    // ---------- approval is per FILE (counted from the files list)
    const files = loc?.files || [];
    const total = files.length;
    const apN = files.filter((f) => f.status === "APPROVED").length;
    const rjN = files.filter((f) => f.status === "REJECTED").length;
    const peN = total - apN - rjN;
    const allApproved = total > 0 ? apN === total : !!loc?.approvedOn;
    const partial = total > 0 && apN > 0 && apN < total;   // some files approved, some not
    const byStage = {};
    events.forEach((e) => { (byStage[e.stage] = byStage[e.stage] || []).push(e); });

    // ---------- journey MAP: one line per file
    const COLS = [
      { key: "Capture",  title: "Uploaded", icon: "📥", filter: "Capture" },
      { key: "Approval", title: "Approval", icon: "✅", filter: "Review" },
      { key: "Use",      title: "In use",   icon: "📂", filter: "Use" },
      { key: "Archive",  title: "Archive",  icon: "📼", filter: "Archive" },
      { key: "Trash",    title: "Trash",    icon: "🗑️", filter: "Trash" },
      { key: "Disposal", title: "Disposal", icon: "📦", filter: "Disposal" },
    ];
    const anyTrash = files.some((f) => f.where === "TRASH");
    const cols = COLS.filter((c) => c.key !== "Trash" || anyTrash);

    // state of ONE file in ONE column:  done | here | wait | bad | next
    const cell = (f, key) => {
      const ap = f.status === "APPROVED";
      const rj = f.status === "REJECTED";
      const wh = f.where;
      switch (key) {
        case "Capture":
          return { s: "done", note: fmtDate(f.createdOn || d.createdOn) };
        case "Approval":
          if (ap) return { s: "done", note: `${f.approvedBy ? `${f.approvedBy} · ` : ""}${fmtDate(f.approvedOn)}` };
          if (rj) return { s: "bad", note: "Rejected" };
          return { s: "wait", note: "Waiting for approval" };
        case "Use":
          if (!ap) return { s: "next", note: "After approval" };
          if (wh === "ACTIVE" || wh === "RESTORED") return { s: "here", note: "Stored and ready" };
          return { s: "done", note: "Was in use" };
        case "Archive":
          if (wh === "ARCHIVE") return { s: "here", note: "In archive" };
          if (wh === "TAPE") return { s: "here", note: "On tape" };
          if (wh === "RESTORED") return { s: "done", note: "Restored" };
          return { s: "next", note: "Not archived" };
        case "Trash":
          return wh === "TRASH" ? { s: "here", note: "In trash" } : { s: "next", note: "-" };
        case "Disposal":
          if (wh === "BIN") return { s: "here", note: "In bin" };
          if (wh === "DELETED") return { s: "here", note: "Deleted" };
          return { s: "next", note: "Not disposed" };
        default:
          return { s: "next", note: "" };
      }
    };
    // the "whole document" line is a summary of all files
    const docCell = (key) => {
      const st = files.map((f) => cell(f, key));
      const n = (x) => st.filter((c) => c.s === x).length;
      if (key === "Capture") return { s: "done", note: fmtDate(d.createdOn) };
      if (key === "Approval") {
        if (total > 0 && rjN === total) return { s: "bad", note: "All rejected" };
        if (allApproved) return { s: "done", note: `${apN} of ${total} approved` };
        return { s: "wait", note: `${apN} of ${total} approved`, tag: "YOU ARE HERE" };
      }
      // the whole document cannot move past Approval until EVERY file is approved
      if (!allApproved) return { s: "next", note: "After all files are approved" };
      if (n("here") > 0) return { s: "here", note: `${n("here")} of ${total} file(s)` };
      if (n("done") > 0) return { s: "done", note: "Done" };
      return { s: "next", note: "Not yet" };
    };
    const NODE = {
      done: { bg: "#16a34a", fg: "#fff" },
      here: { bg: "#2563eb", fg: "#fff" },
      wait: { bg: "#d97706", fg: "#fff" },
      bad:  { bg: "#dc2626", fg: "#fff" },
      next: { bg: "#e5e7eb", fg: "#9ca3af" },
    };
    const LINE = { done: "#16a34a", here: "#16a34a", wait: "#d97706", bad: "#dc2626", next: "#d1d5db" };
    const nodeIcon = (c, col) => (c.s === "done" ? "✓" : c.s === "wait" ? "⏳" : c.s === "bad" ? "⛔" : col.icon);
    const GRID = `minmax(170px, 1.5fr) repeat(${cols.length}, minmax(96px, 1fr))`;

    // one circle with its line and note
    const mapCell = (c, col, j, size, key) => {
      const st = NODE[c.s];
      return (
        <div key={key} style={{ position: "relative", textAlign: "center", padding: "4px 2px" }}>
          {j > 0 && (
            <div style={{
              position: "absolute", top: size / 2 + 2, left: "-50%", width: "100%", height: 4, borderRadius: 2,
              background: LINE[c.s], zIndex: 0,
            }} />
          )}
          <div style={{
            position: "relative", zIndex: 1, width: size, height: size, borderRadius: "50%", margin: "0 auto",
            background: st.bg, color: st.fg, display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: size * 0.5, fontWeight: 700, opacity: c.s === "next" ? 0.9 : 1,
            animation: c.s === "here" ? "lcPulse 1.8s infinite" : c.s === "wait" ? "lcPulseAmber 1.8s infinite" : "none",
          }}>{nodeIcon(c, col)}</div>
          <div style={{ fontSize: 11, color: c.s === "next" ? "#9ca3af" : "#374151", marginTop: 3, lineHeight: 1.2, wordBreak: "break-word" }}>
            {c.note}
          </div>
          {c.tag && (
            <div style={{
              display: "inline-block", marginTop: 3, background: st.bg, color: "#fff", fontSize: 10,
              fontWeight: 700, borderRadius: 8, padding: "1px 8px",
            }}>{c.tag}</div>
          )}
        </div>
      );
    };

    // ---------- what happened
    const counts = { All: events.length };
    events.forEach((e) => { counts[e.stage] = (counts[e.stage] || 0) + 1; });
    let list = stageFilter === "All" ? [...events] : events.filter((e) => e.stage === stageFilter);
    if (newestFirst) list = list.slice().reverse();
    const merged = []; // identical actions in the same minute become one line "x2"
    list.forEach((e) => {
      const last = merged[merged.length - 1];
      if (last && last.activity === e.activity && last.by === e.by && (last.at || "").slice(0, 16) === (e.at || "").slice(0, 16)) {
        last.times += 1;
      } else {
        merged.push({ ...e, times: 1 });
      }
    });
    const groups = [];
    merged.forEach((e) => {
      const label = dayLabel(e.at);
      const g = groups[groups.length - 1];
      if (g && g.label === label) g.items.push(e); else groups.push({ label, items: [e] });
    });
    const lastEvent = events.length ? events[events.length - 1] : null;
    const ret = loc?.retention;

    // ---------- retention
    let retention;
    if (!ret) {
      retention = <div style={{ color: "#6b7280" }}>Retention details are not available.</div>;
    } else if (!ret.rule) {
      retention = (
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <span style={{ fontSize: 30 }}>♾️</span>
          <div style={{ color: "#4b5563" }}>
            No retention rule is set for this category. The document will be <b>kept until an administrator creates a rule</b>.
          </div>
        </div>
      );
    } else if (!ret.started) {
      retention = (
        <div style={{ color: "#4b5563" }}>
          Rule: keep for <b>{ret.years} year(s)</b> after approval.{" "}
          {partial
            ? <>The timer starts when <b>all files</b> are approved ({apN} of {total} approved now).</>
            : "The timer starts when the document is approved."}
        </div>
      );
    } else {
      const over = ret.daysLeft <= 0;
      retention = (
        <div>
          <div style={{ fontSize: 26, fontWeight: 800, color: over ? "#b91c1c" : "#15803d" }}>
            {over ? "Retention is over" : `${ret.daysLeft.toLocaleString()} days left`}
          </div>
          <div style={{ fontSize: 13, color: "#4b5563", marginBottom: 8 }}>
            {over
              ? `The keeping period ended ${Math.abs(ret.daysLeft)} day(s) ago. The System Admin decides what happens next.`
              : "before this document becomes eligible for disposal."}
          </div>
          <div style={{ height: 14, background: "#e5e7eb", borderRadius: 7, overflow: "hidden" }}>
            <div style={{
              width: `${Math.max(ret.percent, 3)}%`, height: "100%", borderRadius: 7,
              background: over ? "linear-gradient(90deg,#f59e0b,#dc2626)" : "linear-gradient(90deg,#22c55e,#0ea5e9)",
            }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#6b7280", marginTop: 4 }}>
            <span>Approved {fmtDate(ret.baseDate)}</span>
            <span>Keep {ret.years} year(s)</span>
            <span>Disposable {fmtDate(ret.eligibleOn)}</span>
          </div>
        </div>
      );
    }

    // ---------- "in short" story
    const sentences = [];
    sentences.push(<span key="a">📄 <b>{d.fileNo || "This document"}</b> was uploaded by <b>{owner}</b> on <b>{fmtDate(d.createdOn)}</b>.</span>);
    if (partial) {
      sentences.push(
        <span key="b">
          ✅ <b>{apN} of {total}</b> files are approved{loc?.approvedOn ? <> (last on <b>{fmtDate(loc.approvedOn)}</b>)</> : null}.
          {" "}⏳ {peN > 0 ? <><b>{peN}</b> waiting for approval</> : null}
          {peN > 0 && rjN > 0 ? ", " : null}
          {rjN > 0 ? <><b>{rjN}</b> rejected</> : null}.
        </span>
      );
    } else if (allApproved && loc?.approvedOn) {
      sentences.push(<span key="b">✅ It was approved on <b>{fmtDate(loc.approvedOn)}</b>.</span>);
    } else if (code === "REJECTED") {
      sentences.push(<span key="b">⛔ It was <b>rejected</b> by the approver.</span>);
    } else {
      sentences.push(<span key="b">⏳ It is <b>still waiting for approval</b>.</span>);
    }
    sentences.push(
      <span key="c">{w.icon} Right now it is <b style={{ color: w.color }}>{(loc?.whereLabel || w.label).toLowerCase()}</b>{loc?.whereDetail ? ` (${loc.whereDetail})` : ""}.</span>
    );
    if (loc?.legalHold) {
      sentences.push(<span key="d">⚖️ It is under <b>legal hold</b> (case {loc.holdCase || "-"}), so it cannot be archived or disposed.</span>);
    }
    if (ret && ret.rule && ret.started) {
      sentences.push(
        <span key="e">⏳ {ret.daysLeft > 0
          ? <>It will be kept until <b>{fmtDate(ret.eligibleOn)}</b> ({ret.daysLeft.toLocaleString()} days left).</>
          : <>Its keeping period is <b>over</b>.</>}</span>
      );
    } else if (ret && !ret.rule) {
      sentences.push(<span key="e">♾️ No retention rule is set, so it is kept until an admin sets one.</span>);
    }

    return (
      <div id="lc-overlay" style={{
        position: "fixed", inset: 0, zIndex: 2000, overflowY: "auto",
        background: "linear-gradient(180deg, #e6eefb 0%, #f5f7fb 320px)",
        WebkitPrintColorAdjust: "exact", printColorAdjust: "exact",
      }}>
        <style>{`
          @keyframes lcPulse { 0% { box-shadow: 0 0 0 0 rgba(37,99,235,.55);} 70% { box-shadow: 0 0 0 14px rgba(37,99,235,0);} 100% { box-shadow: 0 0 0 0 rgba(37,99,235,0);} }
          @keyframes lcPulseAmber { 0% { box-shadow: 0 0 0 0 rgba(217,119,6,.55);} 70% { box-shadow: 0 0 0 12px rgba(217,119,6,0);} 100% { box-shadow: 0 0 0 0 rgba(217,119,6,0);} }
          @keyframes lcFade { from { opacity: 0; transform: translateY(8px);} to { opacity: 1; transform: none;} }
          .lc-fade { animation: lcFade .45s ease both; }
          .lc-lift { transition: transform .15s ease, box-shadow .15s ease; }
          .lc-lift:hover { transform: translateY(-2px); box-shadow: 0 6px 16px rgba(30,58,110,.15) !important; }
          .lc-grid { display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr); gap: 16px; align-items: start; }
          .lc-main { grid-column: 1; grid-row: 1; min-width: 0; }
          .lc-side { grid-column: 2; grid-row: 1; min-width: 0; }
          @media (max-width: 1000px) {
            .lc-grid { grid-template-columns: minmax(0, 1fr); }
            .lc-main, .lc-side { grid-column: 1; grid-row: auto; }
          }
          @media print {
            body * { visibility: hidden !important; }
            #lc-overlay, #lc-overlay * { visibility: visible !important; }
            #lc-overlay { position: absolute !important; left: 0; top: 0; width: 100%; overflow: visible !important; background: #fff !important; }
            .lc-noprint { display: none !important; }
            .lc-grid { display: block !important; }
            .lc-fade { animation: none !important; }
          }
        `}</style>

        <div style={{ width: "100%", boxSizing: "border-box", padding: "20px 28px 40px" }}>
          {/* top bar - stays at the top while you scroll */}
          <div style={{
            position: "sticky", top: 0, zIndex: 20, margin: "-20px -28px 16px", padding: "12px 28px",
            background: "rgba(230,238,251,.96)", backdropFilter: "blur(6px)", borderBottom: "1px solid #d5e0f3",
            display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap",
          }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ color: "#1e3a6e", fontSize: 22, fontWeight: 800, lineHeight: 1.1 }}>Document Lifecycle</div>
              <div style={{ color: "#4b5563", fontSize: 13, wordBreak: "break-word" }}>
                <b>{d.fileNo || "-"}</b>{d.title ? ` · ${d.title}` : ""}
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <span style={pill(code, { fontSize: 13, padding: "4px 12px" })}>{w.icon} {loc?.whereLabel || w.label}</span>
              <div className="lc-noprint" style={{ display: "flex", gap: 8 }}>
                <button style={btn("#27ae60", { fontWeight: 700 })} onClick={() => window.print()}>🖨️ Print</button>
                <button style={btn("#e74c3c", { fontWeight: 700 })} onClick={close}>✕ Close</button>
              </div>
            </div>
          </div>

          {/* ---------- 1. WHAT IS IT + WHERE IS IT ---------- */}
          <div className="lc-fade" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(330px, 1fr))", gap: 16, marginBottom: 16 }}>
            <div style={{
              background: "linear-gradient(135deg, #1e3a6e, #2b7bb9)", color: "#fff", borderRadius: 16, padding: 22,
              boxShadow: "0 4px 14px rgba(30,58,110,.3)",
            }}>
              <div style={{ fontSize: 11, letterSpacing: 1.5, opacity: 0.8 }}>DOCUMENT</div>
              <div style={{ fontSize: 30, fontWeight: 800, wordBreak: "break-word", lineHeight: 1.15 }}>{d.fileNo || "-"}</div>
              <div style={{ fontSize: 17, margin: "4px 0 14px", wordBreak: "break-word" }}>{d.title || "-"}</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {[["🏢", "Branch", d.branchName], ["🧩", "Department", d.departmentName], ["🏷️", "Category", d.categoryName]].map(([ic, k, v]) => (
                  <span key={k} title={k} style={{ background: "rgba(255,255,255,.18)", borderRadius: 16, padding: "4px 12px", fontSize: 13 }}>
                    {ic} {v || "-"}
                  </span>
                ))}
              </div>
              {d.subject && <div style={{ fontSize: 13, opacity: 0.9, marginTop: 12 }}>📝 {d.subject}</div>}
            </div>

            <div style={{
              background: "#fff", borderRadius: 16, padding: 22, borderTop: `6px solid ${w.color}`,
              boxShadow: "0 4px 14px rgba(30,58,110,.12)",
            }}>
              <div style={lab}>Where is it now?</div>
              <div style={{ display: "flex", alignItems: "center", gap: 14, margin: "8px 0 10px" }}>
                <span style={{
                  width: 66, height: 66, borderRadius: "50%", background: w.bg, fontSize: 34, flexShrink: 0,
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>{w.icon}</span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 26, fontWeight: 800, color: w.color, lineHeight: 1.1 }}>{loc?.whereLabel || w.label}</div>
                  {loc?.whereDetail && <div style={{ fontSize: 13, color: "#6b7280", wordBreak: "break-word" }}>{loc.whereDetail}</div>}
                </div>
              </div>
              <div style={{ fontSize: 14, color: "#374151", marginBottom: 10 }}>{w.meaning}</div>
              <div style={{ background: w.bg, color: w.color, borderRadius: 10, padding: "8px 12px", fontSize: 14, fontWeight: 600 }}>
                👉 What you can do: <span style={{ fontWeight: 500 }}>{w.can}</span>
              </div>
            </div>
          </div>

          {/* alerts */}
          {loc?.legalHold && (
            <div className="lc-fade" style={{ background: "#fef2f2", border: "1px solid #fca5a5", color: "#991b1b", borderRadius: 12, padding: "12px 16px", marginBottom: 12 }}>
              ⚖️ <b>Legal hold</b> (case {loc.holdCase || "-"}
              {loc.holdSince ? `, since ${fmtDate(loc.holdSince)}` : ""}). This document <b>cannot be archived or disposed</b> until the hold is released.
              {loc.holdReason ? ` Reason: ${loc.holdReason}` : ""}
            </div>
          )}
          {loc?.lockedBy && (
            <div className="lc-fade" style={{ background: "#fffbeb", border: "1px solid #fcd34d", color: "#92400e", borderRadius: 12, padding: "12px 16px", marginBottom: 12 }}>
              🔒 Being edited by <b>{loc.lockedBy}</b> right now.
            </div>
          )}
          {disp?.status === "ELIGIBLE" && (
            <div className="lc-fade" style={{ background: "#fff7ed", border: "1px solid #fdba74", color: "#9a3412", borderRadius: 12, padding: "12px 16px", marginBottom: 12 }}>
              ⏰ The keeping period is over. This document is <b>in the disposal queue</b>, waiting for the System Admin's decision.
            </div>
          )}
          {disp?.status === "REJECTED" && (
            <div className="lc-fade" style={{ background: "#eff6ff", border: "1px solid #93c5fd", color: "#1e40af", borderRadius: 12, padding: "12px 16px", marginBottom: 12 }}>
              🛡️ The System Admin decided to <b>keep</b> this document{disp.decisionReason ? `: ${disp.decisionReason}` : "."}
            </div>
          )}

          {/* ---------- 2. IN SHORT ---------- */}
          <div className="lc-fade" style={{
            background: "linear-gradient(135deg, #eff6ff, #f0fdf4)", border: "1px solid #bfdbfe", borderRadius: 16,
            padding: "16px 20px", marginBottom: 16,
          }}>
            <div style={{ fontWeight: 800, color: "#1e3a6e", marginBottom: 8 }}>💬 In short</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 15, color: "#1f2937", lineHeight: 1.45 }}>
              {sentences}
            </div>
          </div>

          {/* ---------- 3. JOURNEY MAP ---------- */}
          <div className="lc-fade" style={card}>
            <Head icon="🧭" title="Journey map"
              sub="Approval is done per file, so every file has its own line. Click a column name to see only that part of the history." />

            {files.length === 0 ? (
              <div style={{ color: "#6b7280" }}>File details are not available.</div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <div style={{ minWidth: 520 + cols.length * 60 }}>
                  {/* column names */}
                  <div style={{ display: "grid", gridTemplateColumns: GRID, marginBottom: 4 }}>
                    <div />
                    {cols.map((col) => {
                      const has = !!counts[col.filter];
                      const on = stageFilter === col.filter;
                      return (
                        <div key={col.key}
                          onClick={() => has && setStageFilter(on ? "All" : col.filter)}
                          style={{
                            textAlign: "center", fontWeight: 800, fontSize: 13, padding: "4px 2px", borderRadius: 8,
                            color: on ? "#fff" : "#1e3a6e", background: on ? "#1e3a6e" : "transparent",
                            cursor: has ? "pointer" : "default",
                          }}>
                          {col.icon} {col.title}
                        </div>
                      );
                    })}
                  </div>

                  {/* whole document */}
                  <div style={{
                    display: "grid", gridTemplateColumns: GRID, alignItems: "start", background: "#f1f6ff",
                    border: "1px solid #dbe6fb", borderRadius: 12, padding: "8px 0", marginBottom: 8,
                  }}>
                    <div style={{ padding: "6px 12px" }}>
                      <div style={{ fontWeight: 800, color: "#1e3a6e" }}>📄 Whole document</div>
                      <div style={{ fontSize: 12, color: "#4b5563" }}>{total} file(s) · {apN} approved{peN > 0 ? ` · ${peN} waiting` : ""}{rjN > 0 ? ` · ${rjN} rejected` : ""}</div>
                    </div>
                    {cols.map((col, j) => mapCell(docCell(col.key), col, j, 46, `d-${col.key}`))}
                  </div>

                  {/* one line per file */}
                  {files.map((f, i) => {
                    const ap = APPROVAL[f.status] || APPROVAL.PENDING;
                    return (
                      <div key={i} style={{
                        display: "grid", gridTemplateColumns: GRID, alignItems: "start", borderTop: "1px dashed #e5e7eb", padding: "8px 0",
                      }}>
                        <div style={{ padding: "2px 12px", minWidth: 0 }}>
                          <div title={f.name} style={{ fontWeight: 700, fontSize: 13, wordBreak: "break-word" }}>📄 {f.name}</div>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 3, fontSize: 11 }}>
                            <span style={{ background: "#e5e7eb", borderRadius: 8, padding: "0 7px" }}>v{f.version || "-"}</span>
                            <span style={{ background: ap.bg, color: ap.color, borderRadius: 8, padding: "0 7px", fontWeight: 600 }}>{ap.label}</span>
                          </div>
                        </div>
                        {cols.map((col, j) => mapCell(cell(f, col.key), col, j, 34, `f${i}-${col.key}`))}
                      </div>
                    );
                  })}

                  {/* legend */}
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 12, fontSize: 12, color: "#4b5563" }}>
                    <span><b style={{ color: "#16a34a" }}>✓ green</b> = done</span>
                    <span><b style={{ color: "#2563eb" }}>● blue</b> = where the file is now</span>
                    <span><b style={{ color: "#d97706" }}>⏳ amber</b> = waiting (the whole document stays at Approval until every file is approved)</span>
                    <span><b style={{ color: "#dc2626" }}>⛔ red</b> = rejected</span>
                    <span><b style={{ color: "#9ca3af" }}>○ grey</b> = not reached</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="lc-grid">
            {/* ---------- SIDE ---------- */}
            <div className="lc-side">
              <div className="lc-fade" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10, marginBottom: 16 }}>
                {[
                  ["👤", "#7c3aed", "Uploaded by", owner],
                  ["📅", "#0369a1", "Created", d.createdOn ? `${fmtDate(d.createdOn)} ${fmtTime(d.createdOn)}` : "-"],
                  ["⏱️", "#b45309", "Age", ageText(d.createdOn)],
                  ["✅", "#15803d", "Approved on", partial ? `${apN} of ${total} files` : allApproved && loc?.approvedOn ? fmtDate(loc.approvedOn) : "Not yet"],
                  ["📎", "#0f766e", "Files", loc?.files ? `${loc.files.length} file(s)` : "-"],
                  ["🕘", "#b91c1c", "Last activity", lastEvent ? `${ago(lastEvent.at)} (${lastEvent.by || "-"})` : "-"],
                ].map(([ic, col, k, v]) => (
                  <div key={k} className="lc-lift" style={{
                    background: "#fff", borderRadius: 12, padding: "12px", border: "1px solid #e8edf5",
                    boxShadow: "0 2px 6px rgba(30,58,110,.06)", display: "flex", gap: 10, alignItems: "center",
                  }}>
                    <span style={{
                      width: 38, height: 38, borderRadius: 10, background: `${col}1a`, fontSize: 18, flexShrink: 0,
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}>{ic}</span>
                    <div style={{ minWidth: 0 }}>
                      <div style={lab}>{k}</div>
                      <div style={{ fontWeight: 700, color: "#1f2937", wordBreak: "break-word", fontSize: 14 }}>{v}</div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="lc-fade" style={card}>
                <Head icon="⏳" title="How long will it be kept?" sub="Retention period" color="#0ea5e9" />
                {retention}
              </div>

              {disp && (disp.status === "DISPOSED" || disp.decisionOn) && (
                <div className="lc-fade" style={card}>
                  <Head icon="📦" title="Disposal details" color="#b91c1c" />
                  <div style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
                    <span>Decision by <b>{disp.decisionBy || "-"}</b> on <b>{fmtDate(disp.decisionOn)}</b></span>
                    {disp.decisionReason && <span>Reason: <b>{disp.decisionReason}</b></span>}
                    {disp.status === "DISPOSED" && disp.purgeOn && !disp.purgedOn && <span>In bin until <b>{fmtDate(disp.purgeOn)}</b></span>}
                    {disp.purgedOn && <span>Deleted for good on <b>{fmtDate(disp.purgedOn)}</b></span>}
                    {disp.tapeFiles > 0 && <span>⚠️ {disp.tapeFiles} file(s) also exist on tape: {disp.tapeNote}</span>}
                  </div>
                </div>
              )}

              <details className="lc-noprint lc-fade" style={card}>
                <summary style={{ cursor: "pointer", fontWeight: 800, color: "#1e3a6e" }}>ℹ️ What do the places mean?</summary>
                <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
                  {Object.keys(WHERE).map((k) => (
                    <div key={k} style={{ fontSize: 13 }}>
                      <span style={pill(k)}>{WHERE[k].icon} {WHERE[k].label}</span>
                      <div style={{ color: "#4b5563", marginTop: 2 }}>{WHERE[k].meaning}</div>
                    </div>
                  ))}
                </div>
              </details>
            </div>

            {/* ---------- MAIN ---------- */}
            <div className="lc-main">
              {loc?.files && loc.files.length > 0 && (
                <div className="lc-fade" style={card}>
                  <Head icon="📎" title="Files and where each one is" sub={`${loc.files.length} file(s) in this document`} color="#0f766e" />
                  {loc.files.map((f, i) => {
                    const ap = APPROVAL[f.status] || APPROVAL.PENDING;
                    return (
                      <div key={i} style={{
                        border: "1px solid #e5e7eb", borderRadius: 12, padding: "10px 14px", marginBottom: 8,
                        display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", background: "#fafbfd",
                      }}>
                        <div style={{ flex: "1 1 260px", minWidth: 0 }}>
                          <div style={{ fontWeight: 700, wordBreak: "break-word" }}>📄 {f.name}</div>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6, fontSize: 12 }}>
                            <span style={{ background: "#e5e7eb", borderRadius: 10, padding: "1px 9px" }}>Version {f.version || "-"}</span>
                            {f.size && <span style={{ background: "#e5e7eb", borderRadius: 10, padding: "1px 9px" }}>{f.size}</span>}
                            <span style={{ background: ap.bg, color: ap.color, borderRadius: 10, padding: "1px 9px", fontWeight: 600 }}>{ap.label}</span>
                          </div>
                          {f.folder && <div style={{ color: "#9ca3af", fontSize: 11, marginTop: 4, wordBreak: "break-all" }}>📁 {f.folder}</div>}
                        </div>
                        <div style={{ flex: "0 1 230px" }}>
                          <div style={lab}>Where it is</div>
                          <span style={pill(f.where)}>{whereOf(f.where).icon} {f.whereLabel}</span>
                          {f.whereDetail && <div style={{ color: "#6b7280", fontSize: 12, marginTop: 3, wordBreak: "break-word" }}>{f.whereDetail}</div>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="lc-fade" style={card}>
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                  <Head icon="🕘" title="What happened to this document" sub="Every action, with who did it and when" color="#7c3aed" />
                  <button className="lc-noprint" style={btn("#6b7280", { padding: "4px 12px", fontSize: 12, height: 30 })}
                    onClick={() => setNewestFirst(!newestFirst)}>
                    {newestFirst ? "Newest first ↓" : "Oldest first ↑"}
                  </button>
                </div>

                <div className="lc-noprint" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
                  {["All", ...STAGES.map((s) => s.key)].filter((k) => k === "All" || counts[k]).map((k) => {
                    const on = stageFilter === k;
                    const c = k === "All" ? "#1e3a6e" : STAGE_COLOR[k];
                    return (
                      <button key={k} onClick={() => setStageFilter(k)} style={{
                        border: `1px solid ${c}`, background: on ? c : "#fff", color: on ? "#fff" : c,
                        borderRadius: 16, padding: "3px 12px", fontSize: 12, cursor: "pointer", fontWeight: 600,
                      }}>
                        {k === "All" ? "All" : STAGE_LABEL[k]} ({counts[k] || 0})
                      </button>
                    );
                  })}
                </div>

                {groups.length === 0 && <div style={{ color: "#6b7280" }}>No history found.</div>}
                {groups.map((g) => (
                  <div key={g.label} style={{ marginBottom: 14 }}>
                    <div style={{
                      fontSize: 12, fontWeight: 800, color: "#1e3a6e", background: "#e6eefb", borderRadius: 8,
                      padding: "3px 12px", display: "inline-block", marginBottom: 8,
                    }}>📆 {g.label}</div>
                    <div style={{ borderLeft: "3px solid #e5e7eb", marginLeft: 14, paddingLeft: 18 }}>
                      {g.items.map((e, i) => {
                        const sc = STAGE_COLOR[e.stage] || "#6b7280";
                        const st = STAGES.find((x) => x.key === e.stage);
                        return (
                          <div key={i} style={{ position: "relative", marginBottom: 12 }}>
                            <span style={{
                              position: "absolute", left: -36, top: 0, width: 30, height: 30, borderRadius: "50%", background: sc,
                              color: "#fff", fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center",
                              boxShadow: "0 0 0 4px #fff",
                            }}>{st ? st.icon : "•"}</span>
                            <div style={{ fontSize: 15, color: "#111827" }}>
                              {sentence(e)}
                              {e.times > 1 && (
                                <span style={{ marginLeft: 6, background: "#e5e7eb", borderRadius: 10, padding: "0 7px", fontSize: 11 }}>x{e.times}</span>
                              )}
                              {e.status && e.status !== "Success" && (
                                <span style={{ marginLeft: 6, background: "#fee2e2", color: "#b91c1c", borderRadius: 10, padding: "0 7px", fontSize: 11 }}>{e.status}</span>
                              )}
                            </div>
                            <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>
                              <span style={{
                                background: `${sc}1a`, color: sc, fontWeight: 700, borderRadius: 8, padding: "0 8px", marginRight: 6,
                              }}>{STAGE_LABEL[e.stage] || e.stage}</span>
                              🕐 {fmtTime(e.at)} · {ago(e.at)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
                <div style={{ fontSize: 11, color: "#9ca3af", marginTop: 6 }}>
                  Only changes are listed here (viewing and downloading are not part of this history).
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ================================================================== LIST PAGE
  return (
    <div className="">
      <div className="title">
        <h1><AutoTranslate>Document Lifecycle</AutoTranslate></h1>
      </div>

      {popup && <Popup message={popup.message} type={popup.type} onClose={popup.onClose} />}

      <div className="card">
        <div className="grid grid-col-4 mb-4">
          <div className="form-group">
            <label htmlFor="itemsPerPage"><AutoTranslate>Show:</AutoTranslate></label>
            <select
              id="itemsPerPage"
              value={itemsPerPage}
              onChange={(e) => { setItemsPerPage(Number(e.target.value)); setCurrentPage(1); }}
            >
              {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="searchId"><AutoTranslate>Search</AutoTranslate></label>
            <input
              type="text"
              id="searchId"
              placeholder="Search file no or title..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div className="table-wrapper">
          <table className="">
            <thead>
              <tr>
                <th className="text-center"><AutoTranslate>SN</AutoTranslate></th>
                <th><AutoTranslate>File No</AutoTranslate></th>
                <th><AutoTranslate>Title</AutoTranslate></th>
                <th><AutoTranslate>Category</AutoTranslate></th>
                <th><AutoTranslate>Branch</AutoTranslate></th>
                <th><AutoTranslate>Department</AutoTranslate></th>
                <th><AutoTranslate>Where is it now?</AutoTranslate></th>
                <th><AutoTranslate>Uploaded Date</AutoTranslate></th>
                <th><AutoTranslate>User Name</AutoTranslate></th>
                <th className="text-center"><AutoTranslate>No. Of Attached Files</AutoTranslate></th>
                <th className="text-center"><AutoTranslate>Lifecycle</AutoTranslate></th>
              </tr>
            </thead>
            <tbody>
              {rows.length > 0 ? (
                rows.map((f, index) => {
                  const w = whereOf(f.where);
                  return (
                    <tr key={f.id}>
                      <td className="text-center">{(currentPage - 1) * itemsPerPage + index + 1}</td>
                      <td>{f.fileNo}</td>
                      <td>{f.title}</td>
                      <td>{f.categoryName}</td>
                      <td>{f.branchName || <AutoTranslate>No Branch</AutoTranslate>}</td>
                      <td>{f.departmentName || <AutoTranslate>No Department</AutoTranslate>}</td>
                      <td>
                        <span style={pill(f.where)} title={f.whereDetail || ""}>{w.icon} {f.whereLabel}</span>
                        {f.legalHold && (
                          <span style={{ ...pill("REJECTED"), marginLeft: 4 }} title="Legal hold">⚖️ Hold</span>
                        )}
                      </td>
                      <td>{f.createdOn ? fmtDate(f.createdOn) : "-"}</td>
                      <td>{f.owner || "N/A"}</td>
                      <td className="text-center">{f.filesCount}</td>
                      <td className="text-center">
                        <button
                          style={btn("#2563eb", { padding: "5px 12px", fontSize: 13, whiteSpace: "nowrap" })}
                          onClick={() => openLifecycle(f.id)}
                          disabled={openingId === f.id}
                        >
                          {openingId === f.id ? "Opening..." : "🔍 Lifecycle"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="11" className="text-center">
                    {loading ? <AutoTranslate>Loading...</AutoTranslate> : <AutoTranslate>No data found.</AutoTranslate>}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls (same as the other pages) */}
        <div className="paginationWp">
          <div className="items">
            <div className="paginationText">
              <span className="text-sm text-gray-700">
                <AutoTranslate>
                  {`Showing ${total > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0} to ${Math.min(currentPage * itemsPerPage, total)} of ${total} entries.`}
                </AutoTranslate>
              </span>
              <span className="text-sm text-gray-700 mx-2">
                (<AutoTranslate>Pages</AutoTranslate> {totalPages})
              </span>
            </div>
          </div>
          <div className="items">
            <div className="paginationBtn">
              <button
                title={`${currentPage === 1 || totalPages === 0 ? "End" : "Previous"}`}
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                disabled={currentPage === 1 || totalPages === 0}
                className={`${currentPage === 1 || totalPages === 0 ? "cursor-not-allowed" : ""}`}
              >
                <IoIosArrowBack />
              </button>

              {totalPages > 0 && getPageNumbers().map((page) => (
                <button key={page} onClick={() => setCurrentPage(page)} className={`${currentPage === page ? "active" : ""}`}>
                  {page}
                </button>
              ))}

              <button
                title={`${currentPage === totalPages || totalPages === 0 ? "End" : "Next"}`}
                onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages || totalPages === 0}
                className={`${currentPage === totalPages || totalPages === 0 ? "cursor-not-allowed" : ""}`}
              >
                <IoIosArrowForward />
              </button>
            </div>
          </div>
        </div>
      </div>

      {data && renderStory()}
    </div>
  );
};

export default DocumentLifecycle;