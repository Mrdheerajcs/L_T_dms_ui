import React, { useEffect, useMemo, useState } from "react";
import apiClient from "../API/apiClient";
import {
  API_HOST,
  DOCUMENTHEADER_API,
  DEPAETMENT_API,
  SYSTEM_ADMIN,
  BRANCH_ADMIN,
} from "../API/apiConfig";
import AutoTranslate from "../i18n/AutoTranslate";

const S = {
  overlay: {
    position: "fixed", inset: 0, background: "rgba(15,23,42,0.45)",
    display: "flex", alignItems: "center", justifyContent: "center", zIndex: 10001, padding: 16,
  },
  box: {
    background: "#fff", borderRadius: 12, width: "100%", maxWidth: 520, maxHeight: "90vh",
    overflowY: "auto", padding: 20, boxShadow: "0 20px 50px rgba(15,23,42,0.3)",
  },
  label: { display: "block", fontSize: 13, color: "#475569", margin: "12px 0 4px" },
  input: {
    width: "100%", padding: "6px 10px", border: "1px solid #cbd5e1", borderRadius: 6,
    height: 36, background: "#fff",
  },
  btn: (bg) => ({
    background: bg, color: "#fff", border: "none", borderRadius: 6, padding: "0 16px",
    height: 36, width: "auto", cursor: "pointer", fontSize: 14, whiteSpace: "nowrap",
  }),
};

const statusColor = { OK: "#16a34a", SKIPPED: "#d97706", FAILED: "#dc2626" };

/**
 * Props:
 *   open, clipboard ({mode, kind, ids, folder, label}), onClose(), onDone(result)
 */
const PasteDialog = ({ open, clipboard, onClose, onDone }) => {
  const role = localStorage.getItem("role");
  const isAdmin = role === SYSTEM_ADMIN;
  const isBranchAdmin = role === BRANCH_ADMIN;

  const [categories, setCategories] = useState([]);
  const [branches, setBranches] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [me, setMe] = useState(null);

  const [categoryId, setCategoryId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [departmentId, setDepartmentId] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!open) return;
    setError("");
    setResult(null);
    setCategoryId("");
    (async () => {
      try {
        const userId = localStorage.getItem("id");
        const [c, b, d, e] = await Promise.all([
          apiClient.get(`${API_HOST}/CategoryMaster/findAll`),
          apiClient.get(`${API_HOST}/branchmaster/findAll`),
          apiClient.get(`${DEPAETMENT_API}/findAll`),
          apiClient.get(`${API_HOST}/employee/findById/${userId}`),
        ]);
        setCategories(c.data || []);
        setBranches(b.data || []);
        setDepartments(d.data || []);
        setMe(e.data || null);
        setBranchId(String(e.data?.branch?.id ?? ""));
        setDepartmentId(String(e.data?.department?.id ?? ""));
      } catch (err) {
        setError("Could not load the list of folders. Please try again.");
      }
    })();
  }, [open]);

  const visibleDepartments = useMemo(() => {
    const b = isAdmin ? branchId : String(me?.branch?.id ?? "");
    return departments.filter((d) => !b || String(d.branch?.id) === b);
  }, [departments, branchId, isAdmin, me]);

  if (!open || !clipboard) return null;

  const isMove = clipboard.mode === "MOVE";

  const submit = async () => {
    setError("");
    if (!categoryId) return setError("Please choose the destination category.");
    if (isAdmin && (!branchId || !departmentId)) return setError("Please choose the branch and department.");
    if (isBranchAdmin && !departmentId) return setError("Please choose the department.");

    const body = {
      mode: clipboard.mode,
      categoryId: Number(categoryId),
      branchId: isAdmin ? Number(branchId) : null,
      departmentId: isAdmin || isBranchAdmin ? Number(departmentId) : null,
    };
    if (clipboard.kind === "FOLDER") {
      body.sourceCategoryId = clipboard.folder.categoryId;
      body.sourceBranchId = clipboard.folder.branchId || null;
      body.sourceDepartmentId = clipboard.folder.departmentId || null;
    } else {
      body.headerIds = clipboard.ids;
    }

    try {
      setBusy(true);
      const res = await apiClient.post(`${DOCUMENTHEADER_API}/paste`, body);
      setResult(res.data);
    } catch (e) {
      setError(e?.response?.data?.message || "Paste failed. Nothing was changed.");
    } finally {
      setBusy(false);
    }
  };

  const finish = () => {
    const r = result;
    setResult(null);
    onClose();
    if (r && onDone) onDone(r);
  };

  return (
    <div style={S.overlay} data-no-global-enter="true">
      <div style={S.box}>
        <h2 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>
          <AutoTranslate>{isMove ? "Move here" : "Paste a copy here"}</AutoTranslate>
        </h2>
        <p style={{ fontSize: 13, color: "#475569", margin: "6px 0 0" }}>
          <AutoTranslate>{isMove ? "Moving" : "Copying"}</AutoTranslate>: <strong>{clipboard.label}</strong>
        </p>

        {!result && (
          <>
            {isAdmin && (
              <>
                <label style={S.label}><AutoTranslate>Branch</AutoTranslate></label>
                <select style={S.input} value={branchId}
                  onChange={(e) => { setBranchId(e.target.value); setDepartmentId(""); }}>
                  <option value="">Select...</option>
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </>
            )}

            {(isAdmin || isBranchAdmin) && (
              <>
                <label style={S.label}><AutoTranslate>Department</AutoTranslate></label>
                <select style={S.input} value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
                  <option value="">Select...</option>
                  {visibleDepartments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </>
            )}

            {!isAdmin && !isBranchAdmin && me && (
              <p style={{ fontSize: 13, color: "#475569", marginTop: 12 }}>
                <AutoTranslate>It will go into your own branch and department:</AutoTranslate>{" "}
                <strong>{me.branch?.name} / {me.department?.name}</strong>
              </p>
            )}

            <label style={S.label}><AutoTranslate>Category (folder)</AutoTranslate></label>
            <select style={S.input} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">Select...</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>

            {!isMove && (
              <p style={{ fontSize: 12, color: "#64748b", marginTop: 12 }}>
                <AutoTranslate>
                  The copy has the same status as the original and a new file number ending in -COPY. The original is not changed.
                </AutoTranslate>
              </p>
            )}

            {error && <p style={{ color: "#dc2626", fontSize: 13, marginTop: 10 }}>{error}</p>}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 18 }}>
              <button type="button" style={S.btn("#64748b")} onClick={onClose} disabled={busy}>
                <AutoTranslate>Cancel</AutoTranslate>
              </button>
              <button type="button" style={S.btn("#4f46e5")} onClick={submit} disabled={busy}>
                <AutoTranslate>{busy ? "Working..." : isMove ? "Move" : "Paste"}</AutoTranslate>
              </button>
            </div>
          </>
        )}

        {result && (
          <>
            <p style={{ fontSize: 15, fontWeight: 600, margin: "14px 0 8px" }}>{result.summary}</p>
            <div style={{ maxHeight: 260, overflowY: "auto", border: "1px solid #e2e8f0", borderRadius: 8 }}>
              {result.items.map((it, i) => (
                <div key={i} style={{
                  padding: "8px 10px", borderBottom: "1px solid #f1f5f9", fontSize: 13,
                  background: it.status === "OK" ? "#f0fdf4" : it.status === "SKIPPED" ? "#fffbeb" : "#fef2f2",
                }}>
                  <span style={{ color: statusColor[it.status] || "#334155", fontWeight: 600 }}>
                    {it.status === "OK" ? "DONE" : it.status === "SKIPPED" ? "NOT COPIED" : "FAILED"}
                  </span>{" "}
                  <strong>{it.title}</strong>
                  <div style={{ color: "#334155", marginTop: 2 }}>{it.message}</div>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 16 }}>
              <button type="button" style={S.btn("#4f46e5")} onClick={finish}>
                <AutoTranslate>Done</AutoTranslate>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default PasteDialog;