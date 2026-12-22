import { useState, useEffect, useCallback, useMemo } from "react";
import { IoIosArrowForward, IoIosArrowBack } from "react-icons/io";
import { API_HOST, SYSTEM_ADMIN, BRANCH_ADMIN } from "../API/apiConfig";
import apiClient from "../API/apiClient";
import Popup from "../Components/Popup";
import LoadingComponent from "../Components/LoadingComponent";
import AutoTranslate from "../i18n/AutoTranslate";
import LegalHoldModal from "../Components/LegalHoldModal";

const btn = (bg, extra = {}) => ({
  background: bg, color: "#fff", border: "none", borderRadius: 6,
  padding: "6px 12px", cursor: "pointer", fontSize: 13, ...extra,
});

const TABS = [
  { key: "ELIGIBLE", icon: "⏰", label: "Ready for disposal", sub: "Keep time is over", color: "#d97706", bg: "#fffbeb" },
  { key: "HOLD",     icon: "⚖️", label: "Legal hold", sub: "Cannot be deleted",         color: "#dc2626", bg: "#fef2f2" },
  { key: "KEPT",     icon: "🛡️", label: "Kept", sub: "Decided to keep",               color: "#2563eb", bg: "#eff6ff" },
  { key: "DISPOSED", icon: "📦", label: "Disposed", sub: "Removed documents",           color: "#4b5563", bg: "#f3f4f6" },
];

const PAGE_SIZES = [5, 10, 15, 20];

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtD = (s) => {
  if (!s) return "-";
  const d = new Date(String(s).replace(" ", "T"));
  return isNaN(d) ? s : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};
const pill = (bg, color) => ({
  display: "inline-flex", alignItems: "center", gap: 4, background: bg, color, borderRadius: 14,
  padding: "2px 10px", fontSize: 12, fontWeight: 600, whiteSpace: "nowrap",
});
const fileState = (r) => r.purgedOn ? `Deleted on ${fmtD(r.purgedOn)}` : `In bin until ${fmtD(r.purgeOn)}`;
const arr = (res) => (Array.isArray(res?.data) ? res.data : []);

/** "X year(s) Y month(s)" from retainMonths (fallback retainYears) */
const periodText = (r) => {
  const total = r.retainMonths && r.retainMonths > 0 ? r.retainMonths : (r.retainYears || 0) * 12;
  const y = Math.floor(total / 12);
  const m = total % 12;
  const p = [];
  if (y > 0) p.push(`${y} year(s)`);
  if (m > 0) p.push(`${m} month(s)`);
  return p.length ? p.join(" ") : `${r.retainYears || 0} year(s)`;
};

const DisposalQueue = () => {
  const role = localStorage.getItem("role");
  const isSystem = role === SYSTEM_ADMIN;
  const allowed = isSystem || role === BRANCH_ADMIN;

  const [tab, setTab] = useState("ELIGIBLE");
  const [data, setData] = useState({ ELIGIBLE: [], HOLD: [], KEPT: [], DISPOSED: [] });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [popup, setPopup] = useState(null);
  const [search, setSearch] = useState("");
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [selected, setSelected] = useState([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [modal, setModal] = useState(null);
  const [holdModal, setHoldModal] = useState(null);
  const [findOpen, setFindOpen] = useState(false);
  const [q, setQ] = useState("");
  const [found, setFound] = useState([]);
  const [searching, setSearching] = useState(false);

  const showPopup = (message, type = "info") =>
    setPopup({ message, type, onClose: () => setPopup(null) });
  const errMsg = (e) => e?.response?.data?.message || e?.response?.data?.error || e?.message || "Something went wrong";

  const loadAll = useCallback(async () => {
    setSelected([]);
    try {
      const [e, h, k, d] = await Promise.all([
        apiClient.get(`${API_HOST}/Disposal/queue`, { params: { view: "ELIGIBLE" } }),
        apiClient.get(`${API_HOST}/Disposal/holds`),
        apiClient.get(`${API_HOST}/Disposal/queue`, { params: { view: "KEPT" } }),
        apiClient.get(`${API_HOST}/Disposal/certificate`, { params: { from: from || undefined, to: to || undefined } }),
      ]);
      setData({ ELIGIBLE: arr(e), HOLD: arr(h), KEPT: arr(k), DISPOSED: arr(d) });
    } catch (err) {
      showPopup(errMsg(err), "error");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line
  }, [from, to]);

  useEffect(() => {
    if (allowed) loadAll();
    else setLoading(false);
    // eslint-disable-next-line
  }, []);

  useEffect(() => { setCurrentPage(1); setSelected([]); }, [tab, search, itemsPerPage]);

  const filtered = useMemo(() => {
    const t = search.trim().toLowerCase();
    const list = data[tab] || [];
    if (!t) return list;
    return list.filter((r) =>
      [r.fileNo, r.title, r.categoryName, r.branchName, r.caseReference]
        .filter(Boolean).join(" ").toLowerCase().includes(t));
  }, [data, tab, search]);

  const totalItems = filtered.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage);
  const pageRows = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const getPageNumbers = () => {
    const max = 5;
    const start = Math.floor((currentPage - 1) / max) * max + 1;
    const end = Math.min(start + max - 1, totalPages);
    return Array.from({ length: Math.max(end - start + 1, 0) }, (_, i) => start + i);
  };

  const runScan = async () => {
    try {
      setBusy(true);
      const res = await apiClient.post(`${API_HOST}/Disposal/scan`);
      const n = res.data?.added ?? 0;
      showPopup(n > 0 ? `${n} document(s) are now ready for disposal.` : "No new documents are due.", n > 0 ? "success" : "info");
      await loadAll();
    } catch (e) {
      showPopup(errMsg(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const direct = async (fn, okMsg) => {
    try {
      setBusy(true);
      await fn();
      showPopup(okMsg, "success");
      await loadAll();
    } catch (e) {
      showPopup(errMsg(e), "warning");
    } finally {
      setBusy(false);
    }
  };

  const releaseHold = (h) => direct(() => apiClient.post(`/api/legal-holds/release/${h.holdId}`), "Legal hold released.");
  const reopen = (r) => direct(() => apiClient.patch(`${API_HOST}/Disposal/${r.id}/reopen`), "Sent back to the queue.");
  const undo = (r) => setModal({ type: "undo", row: r, reason: "", confirmed: false });

  // 🆕 files of the document, shown inside the confirm box (read only)
  const [mFiles, setMFiles] = useState(null);
  useEffect(() => {
    setMFiles(null);
    if (!modal || modal.type === "bulk" || !modal.row?.documentId) return;
    let live = true;
    apiClient.get(`${API_HOST}/Disposal/location/${modal.row.documentId}`)
      .then((res) => { if (live) setMFiles(Array.isArray(res.data?.files) ? res.data.files : []); })
      .catch(() => { if (live) setMFiles([]); });
    return () => { live = false; };
    // eslint-disable-next-line
  }, [modal?.type, modal?.row?.documentId]);

  const toggleSel = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const selectable = pageRows.filter((r) => !r.legalHold).map((r) => r.id);
  const allSelected = selectable.length > 0 && selectable.every((id) => selected.includes(id));
  const toggleAll = () => setSelected(allSelected ? selected.filter((id) => !selectable.includes(id)) : [...new Set([...selected, ...selectable])]);

  const submitModal = async () => {
    if (!modal) return;
    const reason = (modal.reason || "").trim();
    if (modal.type !== "undo" && reason.length < 3) return showPopup("Please write a reason.", "warning");
    if (modal.type !== "reject" && modal.type !== "undo" && !modal.confirmed) return showPopup("Please tick the box to confirm.", "warning");
    try {
      setBusy(true);
      if (modal.type === "dispose") {
        const res = await apiClient.patch(`${API_HOST}/Disposal/${modal.row.id}/dispose`, { reason });
        const miss = res.data?.filesMissing || 0;   // 🆕
        showPopup(miss > 0 ? `Document disposed. ${miss} file(s) were not found on disk.` : "Document disposed.", miss > 0 ? "warning" : "success");
      } else if (modal.type === "bulk") {
        const res = await apiClient.post(`${API_HOST}/Disposal/dispose-bulk`, { ids: selected, reason });
        const skipped = res.data?.skipped || [];
        const first = skipped[0]
          ? ` ${(data.ELIGIBLE.find((r) => r.id === skipped[0].id)?.fileNo) || skipped[0].id}: ${skipped[0].message}` : "";
        showPopup(`${res.data?.done ?? 0} disposed, ${skipped.length} skipped.${first}`, skipped.length ? "warning" : "success");
      } else if (modal.type === "reject") {
        await apiClient.patch(`${API_HOST}/Disposal/${modal.row.id}/reject`, { reason });
        showPopup("Document kept.", "success");
      } else if (modal.type === "undo") {
        await apiClient.patch(`${API_HOST}/Disposal/${modal.row.id}/undo`);
        showPopup("Disposal undone.", "success");
      } else if (modal.type === "purge") {
        await apiClient.patch(`${API_HOST}/Disposal/${modal.row.id}/purge`, { reason });
        showPopup("Deleted for good.", "success");
      }
      setModal(null);
      await loadAll();
    } catch (e) {
      showPopup(errMsg(e), "warning");
    } finally {
      setBusy(false);
    }
  };

  const searchDocs = async () => {
    if (q.trim().length < 2) return showPopup("Type at least 2 characters.", "warning");
    try {
      setSearching(true);
      const res = await apiClient.get(`${API_HOST}/Disposal/lookup`, { params: { q: q.trim() } });
      setFound(arr(res));
      if (!arr(res).length) showPopup("No document found.", "info");
    } catch (e) {
      showPopup(errMsg(e), "error");
    } finally {
      setSearching(false);
    }
  };

  const disposed = data.DISPOSED;
  const printCertificate = () => {
    if (!disposed.length) return showPopup("Nothing to print.", "info");
    const body = disposed.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.fileNo)}</td><td>${esc(r.title)}</td>
      <td>${esc(r.categoryName)}</td><td>${esc(r.branchName)}</td><td>${esc(r.departmentName)}</td>
      <td>${esc(periodText(r))}</td><td>${esc(fmtD(r.decisionOn))}</td><td>${esc(r.decisionBy)}</td>
      <td>${esc(r.decisionReason)}</td><td>${esc(r.filesRemoved)} / ${esc(r.filesTotal)}</td>
      <td>${esc(fileState(r))}</td>
      <td>${esc(r.tapeFiles || 0)}${r.tapeNote ? "<br/><small>" + esc(r.tapeNote) + "</small>" : ""}</td></tr>`).join("");
    const w = window.open("", "_blank");
    if (!w) return showPopup("Please allow pop-ups to print.", "warning");
    w.document.write(`<html><head><title>Certificate of Disposal</title>
      <style>body{font-family:Arial,sans-serif;padding:24px}h1{text-align:center}
      table{border-collapse:collapse;width:100%;font-size:12px}th,td{border:1px solid #444;padding:5px;text-align:left}
      th{background:#eee}.sig{margin-top:60px;display:flex;justify-content:space-between}</style></head><body>
      <h1>Certificate of Disposal</h1>
      <p>Period: ${esc(from || "start")} to ${esc(to || "today")} &nbsp; | &nbsp; Printed: ${esc(new Date().toLocaleString())}</p>
      <table><thead><tr><th>#</th><th>File No</th><th>Title</th><th>Category</th><th>Branch</th><th>Department</th>
      <th>Kept for</th><th>Disposed on</th><th>Disposed by</th><th>Reason</th><th>Files removed</th><th>File status</th><th>Tape copies*</th></tr></thead>
      <tbody>${body}</tbody></table>
      <p><small>* Copies on LTO tape cannot be erased by the software and must be removed physically.</small></p>
      <div class="sig"><div>Prepared by: ____________________</div><div>Approved by: ____________________</div></div>
      </body></html>`);
    w.document.close();
    w.focus();
    w.print();
  };

  const downloadCsv = () => {
    if (!disposed.length) return showPopup("Nothing to download.", "info");
    const head = ["File No", "Title", "Category", "Branch", "Department", "Kept for", "Disposed on", "Disposed by", "Reason", "Files removed", "Files total", "File status", "Tape copies", "Tape note"];
    const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = disposed.map((r) => [r.fileNo, r.title, r.categoryName, r.branchName, r.departmentName, periodText(r),
      fmtD(r.decisionOn), r.decisionBy, r.decisionReason, r.filesRemoved, r.filesTotal, fileState(r), r.tapeFiles, r.tapeNote].map(cell).join(","));
    const blob = new Blob([[head.map(cell).join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "disposal_certificate.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const ago = (d) => {
    if (!d) return "";
    const n = Math.floor((Date.now() - new Date(String(d).replace(" ", "T")).getTime()) / 86400000);
    return isNaN(n) ? "" : n <= 0 ? "today" : `${n} day(s) ago`;
  };
  const docCell = (r) => (
    <div>
      <div style={{ fontWeight: 700, color: "#1e3a8a" }}>{r.title || "-"}</div>
      <div style={{ fontSize: 12, color: "#6b7280", margin: "2px 0 4px" }}>{r.fileNo}</div>
      <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
        {r.categoryName && <span style={pill("#eef2ff", "#4338ca")}>{r.categoryName}</span>}
        {r.branchName && <span style={pill("#f3f4f6", "#374151")}>{r.branchName}</span>}
        {r.departmentName && <span style={pill("#f3f4f6", "#374151")}>{r.departmentName}</span>}
      </div>
    </div>
  );
  const note = (a, b) => (<div><div style={{ fontWeight: 600 }}>{a}</div><div style={{ fontSize: 12, color: "#6b7280" }}>{b}</div></div>);
  const row = (children) => <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{children}</div>;

  const columns = {
    ELIGIBLE: [
      { h: "Document", c: docCell },
      { h: "Why is it here?", c: (r) => note(`Kept for ${periodText(r)} - time is over`, `Since ${fmtD(r.eligibleOn)} (${ago(r.eligibleOn)})`) },
      {
        h: "Status", c: (r) => (r.legalHold
          ? <span style={pill("#fee2e2", "#b91c1c")} title={r.holdReason || ""}>⚖️ On hold · {r.holdCase}</span>
          : <span style={pill("#fef3c7", "#b45309")}>⏰ Ready to dispose</span>),
      },
      {
        h: "What do you want to do?", c: (r) => row(<>
          {isSystem && <button style={btn(r.legalHold ? "#9ca3af" : "#b91c1c")} disabled={busy || r.legalHold}
            title={r.legalHold ? "Release the legal hold first" : ""}
            onClick={() => setModal({ type: "dispose", row: r, reason: "", confirmed: false })}>🗑️ Dispose</button>}
          {isSystem && <button style={btn("#0f766e")} disabled={busy}
            onClick={() => setModal({ type: "reject", row: r, reason: "" })}>🛡️ Keep it</button>}
          {!r.legalHold && <button style={btn("#b45309")} disabled={busy}
            onClick={() => setHoldModal({ headerId: r.documentId })}>⚖️ Legal hold</button>}
        </>),
      },
    ],
    HOLD: [
      { h: "Document", c: docCell },
      { h: "Why is it on hold?", c: (r) => note(`Case: ${r.caseReference}`, r.reason) },
      { h: "Since", c: (r) => note(fmtD(r.placedOn), ago(r.placedOn)) },
      { h: "What do you want to do?", c: (r) => <button style={btn("#15803d")} disabled={busy} onClick={() => releaseHold(r)}>✅ Release hold</button> },
    ],
    KEPT: [
      { h: "Document", c: docCell },
      { h: "Why was it kept?", c: (r) => note(r.decisionReason, `By ${r.decisionBy || "-"} on ${fmtD(r.decisionOn)}`) },
      { h: "Status", c: () => <span style={pill("#dbeafe", "#1d4ed8")}>🛡️ Kept</span> },
      { h: "What do you want to do?", c: (r) => (isSystem
          ? <button style={btn("#4f46e5")} disabled={busy} onClick={() => reopen(r)}>↩️ Send back to queue</button> : "-") },
    ],
    DISPOSED: [
      { h: "Document", c: docCell },
      { h: "Disposed", c: (r) => note(`${fmtD(r.decisionOn)} by ${r.decisionBy || "-"}`, r.decisionReason) },
      {
        h: "Where are the files?", c: (r) => row(<>
          {r.purgedOn
            ? <span style={pill("#fecaca", "#7f1d1d")}>❌ {fileState(r)}</span>
            : <span style={pill("#fef3c7", "#b45309")}>📦 {fileState(r)}</span>}
          {r.filesMissing > 0 && <span style={pill("#fee2e2", "#b91c1c")}>⚠️ {r.filesMissing} not found on disk</span>}
          {r.tapeFiles > 0 && <span style={pill("#ffedd5", "#9a3412")} title={r.tapeNote || ""}>📼 {r.tapeFiles} on tape</span>}
        </>),
      },
      {
        h: "What do you want to do?", c: (r) => (isSystem && !r.purgedOn ? row(<>
          <button style={btn("#4f46e5")} disabled={busy} onClick={() => undo(r)}>↩️ Undo</button>
          <button style={btn("#b91c1c")} disabled={busy}
            onClick={() => setModal({ type: "purge", row: r, reason: "", confirmed: false })}>❌ Delete now</button>
        </>) : "-"),
      },
    ],
  };

  const EMPTY = {
    ELIGIBLE: "No document is waiting. Click Scan now to check.",
    HOLD: "No document is on legal hold.",
    KEPT: "No document was kept.",
    DISPOSED: "No document was disposed in this period.",
  };

  if (!allowed) {
    return (
      <div className="">
        <div className="title"><h1><AutoTranslate>Disposal Queue</AutoTranslate></h1></div>
        <div className="card"><AutoTranslate>You are not allowed to open this page.</AutoTranslate></div>
      </div>
    );
  }

  const cols = columns[tab];
  const showCheck = tab === "ELIGIBLE" && isSystem;
  const rowKey = (r) => (tab === "HOLD" ? r.holdId : r.id);

  return (
    <div className="">
      <div className="title"><h1><AutoTranslate>Disposal Queue</AutoTranslate></h1></div>

      {popup && <Popup message={popup.message} type={popup.type} onClose={popup.onClose} />}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12, marginBottom: 14 }}>
        {TABS.map((t) => {
          const on = tab === t.key;
          return (
            <div key={t.key} onClick={() => setTab(t.key)} style={{
              cursor: "pointer", background: on ? t.bg : "#fff", border: `2px solid ${on ? t.color : "#e5e7eb"}`,
              borderRadius: 14, padding: "12px 16px", display: "flex", alignItems: "center", gap: 12,
              boxShadow: on ? "0 4px 12px rgba(0,0,0,.08)" : "none",
            }}>
              <span style={{
                width: 44, height: 44, borderRadius: 12, background: t.bg, fontSize: 22,
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>{t.icon}</span>
              <div>
                <div style={{ fontSize: 24, fontWeight: 800, color: t.color, lineHeight: 1 }}>{data[t.key].length}</div>
                <div style={{ fontSize: 13, color: "#374151", fontWeight: 600 }}><AutoTranslate>{t.label}</AutoTranslate></div>
                <div style={{ fontSize: 12, color: "#6b7280" }}><AutoTranslate>{t.sub}</AutoTranslate></div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="card">
        <div className="grid grid-col-4 mb-4">
          <div className="form-group">
            <label htmlFor="itemsPerPage"><AutoTranslate>Show:</AutoTranslate></label>
            <select id="itemsPerPage" value={itemsPerPage} onChange={(e) => setItemsPerPage(Number(e.target.value))}>
              {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="searchId"><AutoTranslate>Search</AutoTranslate></label>
            <input type="text" id="searchId" placeholder="Search..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {tab === "DISPOSED" && (
            <>
              <div className="form-group"><label>From</label><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
              <div className="form-group"><label>To</label><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
            </>
          )}
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12, alignItems: "center" }}>
          {isSystem && (
            <button style={btn("#0369a1", { padding: "8px 14px" })} disabled={busy} onClick={runScan}>🔍 Scan now</button>
          )}
          <button style={btn("#b45309", { padding: "8px 14px" })} onClick={() => { setFound([]); setQ(""); setFindOpen(true); }}>⚖️ Place legal hold</button>
          {tab === "DISPOSED" && (
            <>
              <button style={btn("#4f46e5", { padding: "8px 14px" })} onClick={loadAll}>Show</button>
              <button style={btn("#15803d", { padding: "8px 14px" })} onClick={printCertificate}>🖨️ Print certificate</button>
              <button style={btn("#0f766e", { padding: "8px 14px" })} onClick={downloadCsv}>⬇ CSV</button>
            </>
          )}
          {showCheck && selected.length > 0 && (
            <>
              <span style={{ marginLeft: "auto", fontWeight: 600 }}>{selected.length} selected</span>
              <button style={btn("#b91c1c", { padding: "8px 14px" })} disabled={busy}
                onClick={() => setModal({ type: "bulk", reason: "", confirmed: false })}>Dispose selected</button>
              <button style={btn("#6b7280", { padding: "8px 14px" })} onClick={() => setSelected([])}>Clear</button>
            </>
          )}
        </div>

        {loading ? <LoadingComponent /> : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  {showCheck && (
                    <th className="text-center">
                      <input type="checkbox" checked={allSelected} onChange={toggleAll} title="Select all on this page" />
                    </th>
                  )}
                  <th className="text-center"><AutoTranslate>SN</AutoTranslate></th>
                  {cols.map((c) => <th key={c.h}><AutoTranslate>{c.h}</AutoTranslate></th>)}
                </tr>
              </thead>
              <tbody>
                {pageRows.length === 0 ? (
                  <tr><td colSpan={cols.length + 2} className="text-center"><AutoTranslate>{search ? "No data found." : EMPTY[tab]}</AutoTranslate></td></tr>
                ) : pageRows.map((r, i) => (
                  <tr key={rowKey(r)}>
                    {showCheck && (
                      <td className="text-center">
                        <input type="checkbox" disabled={r.legalHold} checked={selected.includes(r.id)} onChange={() => toggleSel(r.id)} />
                      </td>
                    )}
                    <td className="text-center">{(currentPage - 1) * itemsPerPage + i + 1}</td>
                    {cols.map((c) => <td key={c.h}>{c.c(r)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="paginationWp">
          <div className="items">
            <div className="paginationText">
              <span className="text-sm text-gray-700">
                <AutoTranslate>
                  {`Showing ${totalItems > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0} to ${Math.min(currentPage * itemsPerPage, totalItems)} of ${totalItems} entries.`}
                </AutoTranslate>
              </span>
              <span className="text-sm text-gray-700 mx-2">
                (<AutoTranslate>Pages</AutoTranslate> {totalPages})
              </span>
            </div>
          </div>
          <div className="items">
            <div className="paginationBtn">
              <button title={currentPage === 1 || totalPages === 0 ? "End" : "Previous"}
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                disabled={currentPage === 1 || totalPages === 0}
                className={currentPage === 1 || totalPages === 0 ? "cursor-not-allowed" : ""}>
                <IoIosArrowBack />
              </button>
              {totalPages > 0 && getPageNumbers().map((p) => (
                <button key={p} onClick={() => setCurrentPage(p)} className={currentPage === p ? "active" : ""}>{p}</button>
              ))}
              <button title={currentPage === totalPages || totalPages === 0 ? "End" : "Next"}
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                disabled={currentPage === totalPages || totalPages === 0}
                className={currentPage === totalPages || totalPages === 0 ? "cursor-not-allowed" : ""}>
                <IoIosArrowForward />
              </button>
            </div>
          </div>
        </div>
      </div>

      <LegalHoldModal
        isOpen={!!holdModal}
        headerId={holdModal?.headerId}
        onClose={() => setHoldModal(null)}
        onSuccess={() => {
          showPopup("Legal hold placed.", "success");
          loadAll();
        }}
      />

      {findOpen && (
        <div className="overlayModal">
          <div className="document-modal">
            <div className="modal-header">
              <div className="modal-title"><h2><AutoTranslate>Place legal hold</AutoTranslate></h2></div>
              <div className="headerRight">
                <button style={btn("#6b7280")} onClick={() => setFindOpen(false)}>Close</button>
              </div>
            </div>
            <div className="modal-body">
              <div className="bodyScroller">
                <div style={{ display: "flex", gap: 10, alignItems: "flex-end", marginBottom: 12, flexWrap: "wrap" }}>
                  <div className="form-group">
                    <label><AutoTranslate>File no or title</AutoTranslate></label>
                    <input type="text" value={q} autoFocus onChange={(e) => setQ(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && searchDocs()} />
                  </div>
                  <button style={btn("#4f46e5", { padding: "8px 14px" })} onClick={searchDocs} disabled={searching}>
                    {searching ? "Searching..." : "Search"}
                  </button>
                </div>
                {found.length > 0 && (
                  <div className="table-wrapper">
                    <table>
                      <thead><tr><th>File No</th><th>Title</th><th>Category</th><th>Branch</th><th className="text-center">Action</th></tr></thead>
                      <tbody>
                        {found.map((d) => (
                          <tr key={d.id}>
                            <td>{d.fileNo}</td><td>{d.title}</td><td>{d.categoryName}</td><td>{d.branchName}</td>
                            <td className="text-center">
                              {d.disposalStatus === "DISPOSED" ? <span style={pill("#fecaca", "#7f1d1d")}>Disposed</span>
                                : d.legalHold ? <span style={pill("#fee2e2", "#b91c1c")}>⚖️ On hold</span>
                                  : (
                                    <button style={btn("#b45309")}
                                      onClick={() => { setFindOpen(false); setHoldModal({ headerId: d.id }); }}>Place hold</button>
                                  )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {modal && (
        <div className="overlayModal">
          <div className="document-modal modal-sm">
            <div className="modal-header">
              <div className="modal-title">
                <h2>
                  {modal.type === "dispose" && <AutoTranslate>Dispose document</AutoTranslate>}
                  {modal.type === "bulk" && <AutoTranslate>Dispose selected documents</AutoTranslate>}
                  {modal.type === "reject" && <AutoTranslate>Keep document</AutoTranslate>}
                  {modal.type === "purge" && <AutoTranslate>Delete for good</AutoTranslate>}
                  {modal.type === "undo" && <AutoTranslate>Undo disposal</AutoTranslate>}
                </h2>
              </div>
            </div>
            <div className="modal-body">
              <div className="bodyScroller">
                <p style={{ marginBottom: 8 }}>
                  {modal.type === "bulk"
                    ? <strong>{selected.length} document(s)</strong>
                    : (<><strong>{modal.row.fileNo}</strong>{" - "}{modal.row.title}</>)}
                </p>
                {modal.type !== "bulk" && (
                  <div style={{ border: "1px solid #e5e7eb", borderRadius: 8, margin: "8px 0 10px", maxHeight: 150, overflowY: "auto" }}>
                    <div style={{ padding: "6px 10px", background: "#f3f4f6", fontSize: 12, fontWeight: 700 }}>
                      <AutoTranslate>All files of this document will be affected</AutoTranslate>{mFiles ? ` (${mFiles.length})` : ""}
                    </div>
                    {mFiles === null ? <div style={{ padding: 10, fontSize: 12 }}>...</div>
                      : mFiles.map((f, i) => (
                        <div key={i} style={{ padding: "6px 10px", fontSize: 12, borderTop: "1px solid #f3f4f6", display: "flex", justifyContent: "space-between", gap: 8 }}>
                          <span style={{ wordBreak: "break-all" }}>{f.name}</span>
                          <span style={{ whiteSpace: "nowrap", color: "#6b7280" }}>{f.version} · {f.size || "-"}</span>
                        </div>
                      ))}
                  </div>
                )}
                {modal.type === "dispose" || modal.type === "bulk" ? (
                  <p style={{ color: "#b45309", marginBottom: 8 }}><AutoTranslate>Files move to the disposal bin. You can undo until the bin date.</AutoTranslate></p>
                ) : null}
                {modal.type === "undo" && (
                  <p style={{ marginBottom: 8 }}><AutoTranslate>All files will be restored and the document goes back to Ready for disposal.</AutoTranslate></p>
                )}
                {modal.type === "purge" && (
                  <p style={{ color: "#b91c1c", marginBottom: 8 }}><AutoTranslate>This cannot be undone.</AutoTranslate></p>
                )}
                {modal.type !== "undo" && (<div className="form-group">
                  <label><AutoTranslate>Reason</AutoTranslate> <span className="text-red-500">*</span></label>
                  <textarea rows="3" value={modal.reason} maxLength={500}
                    onChange={(e) => setModal({ ...modal, reason: e.target.value })} />
                </div>)}
                {modal.type !== "reject" && modal.type !== "undo" && (
                  <label style={{ display: "flex", gap: 8, alignItems: "center", margin: "10px 0" }}>
                    <input type="checkbox" checked={!!modal.confirmed}
                      onChange={(e) => setModal({ ...modal, confirmed: e.target.checked })} />
                    <span><AutoTranslate>I confirm.</AutoTranslate></span>
                  </label>
                )}
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 10 }}>
                  <button style={btn("#6b7280", { padding: "8px 14px" })} onClick={() => setModal(null)} disabled={busy}>Cancel</button>
                  <button style={btn(modal.type === "reject" || modal.type === "undo" ? "#4f46e5" : "#b91c1c", { padding: "8px 14px" })}
                    onClick={submitModal} disabled={busy}>
                    {busy ? "Please wait..." : "Confirm"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DisposalQueue;