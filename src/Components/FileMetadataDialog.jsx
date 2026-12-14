import React, { useEffect, useState } from "react";
import AutoTranslate from "../i18n/AutoTranslate";
import MetadataValueInput, { METADATA_TYPES } from "./MetadataValueInput";

const S = {
  overlay: { position: "fixed", inset: 0, background: "rgba(15,23,42,0.45)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 10001, padding: 16 },
  box: { background: "#fff", borderRadius: 12, width: "100%", maxWidth: 720, maxHeight: "90vh", overflowY: "auto", padding: 20, boxShadow: "0 20px 50px rgba(15,23,42,0.3)" },
  input: { padding: "6px 10px", border: "1px solid #cbd5e1", borderRadius: 6, height: 36, background: "#fff", minWidth: 0, width: "100%" },
  btn: (bg) => ({ background: bg, color: "#fff", border: "none", borderRadius: 6, padding: "0 14px", height: 34, width: "auto", cursor: "pointer", fontSize: 13, whiteSpace: "nowrap" }),
};

/**
 * 🆕 Metadata of ONE file (the PDF / image). Nothing is saved here: "Apply" hands the rows back
 * to the page, and they are saved together with the document.
 * Props: open, fileName, rows [{key,dataType,value}], readOnly, onApply(rows), onClose, showPopup
 */
const FileMetadataDialog = ({ open, fileName, rows: initial, readOnly, onApply, onClose, showPopup }) => {
  const [rows, setRows] = useState([]);

  useEffect(() => {
    if (open) setRows((initial || []).map((r) => ({ key: r.key || "", dataType: r.dataType || "STRING", value: r.value ?? "" })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const update = (i, patch) => setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  const keys = rows.map((r) => r.key.trim().toLowerCase()).filter(Boolean);
  const duplicates = keys.filter((k, i) => keys.indexOf(k) !== i);

  const apply = () => {
    if (duplicates.length) return showPopup(`Duplicate key: ${duplicates.join(", ")}`, "warning");
    onApply(rows.filter((r) => r.key.trim()).map((r) => ({ key: r.key.trim(), dataType: r.dataType, value: r.value })));
    onClose();
  };

  return (
    <div style={S.overlay} data-no-global-enter="true">
      <div style={S.box}>
        <h2 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>
          <AutoTranslate>File metadata</AutoTranslate>
        </h2>
        <p style={{ fontSize: 13, color: "#475569", margin: "6px 0 2px", wordBreak: "break-all" }}>📄 {fileName}</p>
        <p style={{ fontSize: 12, color: "#64748b", margin: "0 0 12px" }}>
          {readOnly
            ? <AutoTranslate>This file is approved, so its metadata is locked.</AutoTranslate>
            : <AutoTranslate>Details of this one file. Choose a type: String, Integer, Float or Date. It is saved when you save the document.</AutoTranslate>}
        </p>

        {rows.length === 0 && (
          <p style={{ fontSize: 13, color: "#64748b" }}><AutoTranslate>No metadata for this file yet.</AutoTranslate></p>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {rows.map((r, i) => (
            <div key={i} style={{ display: "grid", gridTemplateColumns: readOnly ? "1.2fr 0.8fr 1.4fr" : "1.2fr 0.8fr 1.4fr auto", gap: 8, alignItems: "center" }}>
              <input style={S.input} placeholder="Key" maxLength={100} value={r.key} disabled={readOnly}
                onChange={(e) => update(i, { key: e.target.value })} />
              <select style={S.input} value={r.dataType} disabled={readOnly}
                onChange={(e) => update(i, { dataType: e.target.value, value: "" })}>
                {METADATA_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
              <MetadataValueInput type={r.dataType} value={r.value} disabled={readOnly} style={S.input}
                onChange={(v) => update(i, { value: v })} />
              {!readOnly && (
                <button type="button" style={S.btn("#dc2626")} onClick={() => setRows((prev) => prev.filter((_, idx) => idx !== i))}>
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>

        {duplicates.length > 0 && <p style={{ color: "#dc2626", fontSize: 13, marginTop: 8 }}>⚠ Duplicate key: {duplicates.join(", ")}</p>}

        {!readOnly && (
          <button type="button" style={{ ...S.btn("#0f766e"), marginTop: 12 }}
            onClick={() => setRows((prev) => [...prev, { key: "", dataType: "STRING", value: "" }])}>
            + <AutoTranslate>Add metadata</AutoTranslate>
          </button>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 18 }}>
          <button type="button" style={S.btn("#64748b")} onClick={onClose}><AutoTranslate>{readOnly ? "Close" : "Cancel"}</AutoTranslate></button>
          {!readOnly && <button type="button" style={S.btn("#4f46e5")} onClick={apply}><AutoTranslate>Apply</AutoTranslate></button>}
        </div>
      </div>
    </div>
  );
};

export default FileMetadataDialog;
