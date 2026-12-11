import React, { useCallback, useEffect, useState } from "react";
import apiClient from "../API/apiClient";
import { API_HOST } from "../API/apiConfig";
import AutoTranslate from "../i18n/AutoTranslate";

const BASE = `${API_HOST}/api/classifications`;

const S = {
  overlay: {
    position: "fixed", inset: 0, background: "rgba(15,23,42,0.45)", display: "flex",
    alignItems: "center", justifyContent: "center", zIndex: 10001, padding: 16,
  },
  box: {
    background: "#fff", borderRadius: 12, width: "100%", maxWidth: 560, maxHeight: "90vh",
    overflowY: "auto", padding: 20, boxShadow: "0 20px 50px rgba(15,23,42,0.3)",
  },
  input: {
    padding: "6px 10px", border: "1px solid #cbd5e1", borderRadius: 6, height: 36,
    background: "#fff", minWidth: 0,
  },
  btn: (bg) => ({
    background: bg, color: "#fff", border: "none", borderRadius: 6, padding: "0 14px",
    height: 34, width: "auto", cursor: "pointer", fontSize: 13, whiteSpace: "nowrap",
  }),
  chip: (color) => ({
    display: "inline-block", background: color, color: "#fff", borderRadius: 12,
    padding: "2px 10px", fontSize: 12, lineHeight: "18px",
  }),
};

const errorText = (e, fallback) => e?.response?.data?.message || fallback;

/**
 * Props:
 *   open, onClose()
 *   doc        a record  -> "Classify this record" (tick labels, then Save)
 *              null      -> only manage my classifications
 *   labelIds   the label ids this record has now (when doc is given)
 *   onChanged  () => void   called after anything was saved
 *   showPopup  (message, type)
 */
const ClassificationDialog = ({ open, onClose, doc, labelIds = [], onChanged, showPopup }) => {
  const [list, setList] = useState([]);
  const [selected, setSelected] = useState([]);
  const [name, setName] = useState("");
  const [color, setColor] = useState("#4f46e5");
  const [editId, setEditId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState("#4f46e5");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiClient.get(BASE);
      setList(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      showPopup(errorText(e, "Could not load your classifications."), "error");
    }
  }, [showPopup]);

  useEffect(() => {
    if (!open) return;
    setSelected(labelIds);
    setName("");
    setEditId(null);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, doc?.id]);

  if (!open) return null;

  const toggle = (id) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const create = async () => {
    if (!name.trim()) return showPopup("Please enter a name.", "warning");
    try {
      setBusy(true);
      const res = await apiClient.post(BASE, { name: name.trim(), color });
      setName("");
      if (doc) setSelected((prev) => [...prev, res.data.id]);   // tick the new one for this record
      await load();
      onChanged && onChanged();
    } catch (e) {
      showPopup(errorText(e, "Could not create the classification."), "error");
    } finally {
      setBusy(false);
    }
  };

  const saveEdit = async () => {
    try {
      setBusy(true);
      await apiClient.put(`${BASE}/${editId}`, { name: editName.trim(), color: editColor });
      setEditId(null);
      await load();
      onChanged && onChanged();
    } catch (e) {
      showPopup(errorText(e, "Could not save the change."), "error");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (c) => {
    if (!window.confirm(`Delete "${c.name}"? It is removed from ${c.recordCount} record(s). The records are not deleted.`)) return;
    try {
      setBusy(true);
      await apiClient.patch(`${BASE}/${c.id}/deactivate`) /* 🆕 PATCH: soft delete */;
      setSelected((prev) => prev.filter((x) => x !== c.id));
      await load();
      onChanged && onChanged();
    } catch (e) {
      showPopup(errorText(e, "Could not delete the classification."), "error");
    } finally {
      setBusy(false);
    }
  };

  const saveRecord = async () => {
    try {
      setBusy(true);
      await apiClient.put(`${BASE}/record/${doc.id}`, { classificationIds: selected });
      showPopup("Classifications saved.", "success");
      onChanged && onChanged();
      onClose();
    } catch (e) {
      showPopup(errorText(e, "Could not save."), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={S.overlay} data-no-global-enter="true">
      <div style={S.box}>
        <h2 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>
          <AutoTranslate>{doc ? "Classify this record" : "My classifications"}</AutoTranslate>
        </h2>
        {doc && (
          <p style={{ fontSize: 13, color: "#475569", margin: "6px 0 0" }}>
            <strong>{doc.title}</strong> {doc.fileNo ? `(${doc.fileNo})` : ""}
          </p>
        )}
        <p style={{ fontSize: 12, color: "#64748b", margin: "6px 0 12px" }}>
          <AutoTranslate>
            Classifications are your own labels. Only you can see them, and they never change who can open a record.
          </AutoTranslate>
        </p>

        {list.length === 0 ? (
          <p style={{ fontSize: 13, color: "#64748b" }}>
            <AutoTranslate>You have no classifications yet. Create your first one below.</AutoTranslate>
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {list.map((c) => (
              <div key={c.id} style={{
                display: "flex", alignItems: "center", gap: 8, border: "1px solid #e2e8f0",
                borderRadius: 8, padding: "6px 10px",
              }}>
                {doc && (
                  <input type="checkbox" checked={selected.includes(c.id)} onChange={() => toggle(c.id)} />
                )}
                {editId === c.id ? (
                  <>
                    <input type="color" value={editColor} onChange={(e) => setEditColor(e.target.value)}
                      style={{ width: 36, height: 32, padding: 0, border: "none", background: "none" }} />
                    <input style={{ ...S.input, flex: 1 }} value={editName} maxLength={60}
                      onChange={(e) => setEditName(e.target.value)} />
                    <button type="button" style={S.btn("#16a34a")} onClick={saveEdit} disabled={busy}>Save</button>
                    <button type="button" style={S.btn("#64748b")} onClick={() => setEditId(null)}>Cancel</button>
                  </>
                ) : (
                  <>
                    <span style={S.chip(c.color)}>{c.name}</span>
                    <span style={{ fontSize: 12, color: "#64748b", flex: 1 }}>{c.recordCount} record(s)</span>
                    <button type="button" style={S.btn("#4f46e5")}
                      onClick={() => { setEditId(c.id); setEditName(c.name); setEditColor(c.color); }}>Edit</button>
                    <button type="button" style={S.btn("#dc2626")} onClick={() => remove(c)} disabled={busy}>Delete</button>
                  </>
                )}
              </div>
            ))}
          </div>
        )}

        <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 14, flexWrap: "wrap" }}>
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)}
            style={{ width: 36, height: 34, padding: 0, border: "none", background: "none" }} title="Colour" />
          <input style={{ ...S.input, flex: 1, minWidth: 160 }} placeholder="New classification name" maxLength={60}
            value={name} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); create(); } }} />
          <button type="button" style={S.btn("#0f766e")} onClick={create} disabled={busy}>
            <AutoTranslate>Add</AutoTranslate>
          </button>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 18 }}>
          <button type="button" style={S.btn("#64748b")} onClick={onClose}>
            <AutoTranslate>{doc ? "Cancel" : "Close"}</AutoTranslate>
          </button>
          {doc && (
            <button type="button" style={S.btn("#4f46e5")} onClick={saveRecord} disabled={busy}>
              <AutoTranslate>Save</AutoTranslate>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ClassificationDialog;