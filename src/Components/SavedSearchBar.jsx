import React, { useCallback, useEffect, useState } from "react";
import apiClient from "../API/apiClient";
import { DOCUMENTHEADER_API } from "../API/apiConfig";
import AutoTranslate from "../i18n/AutoTranslate";
import { describeSearch } from "./searchTreeUtils";

const BASE = `${DOCUMENTHEADER_API}/saved-searches`;

const btn = (bg, active) => ({
  background: bg,
  color: "#fff",
  border: active ? "2px solid #1e1b4b" : "2px solid transparent",
  borderRadius: 6,
  padding: "0 12px",
  height: 32,
  width: "auto",
  cursor: "pointer",
  fontSize: 13,
  whiteSpace: "nowrap",
});

const smallBtn = (bg) => ({
  background: bg,
  color: "#fff",
  border: "none",
  borderRadius: 6,
  padding: "0 10px",
  height: 28,
  width: "auto",
  cursor: "pointer",
  fontSize: 12,
  whiteSpace: "nowrap",
});

const errorText = (e, fallback) => e?.response?.data?.message || fallback;

/**
 * Props:
 *   getCurrentSearch() -> { searchType, criteria } | null   what is on the screen right now
 *   onLoad({ searchType, criteria })                         put a stored search back on the screen
 *   refreshKey                                               change it to reload the lists
 *   onMessage(text, type)                                    show a popup
 */
const SavedSearchBar = ({ getCurrentSearch, onLoad, refreshKey, onMessage }) => {
  const [saved, setSaved] = useState([]);
  const [history, setHistory] = useState([]);
  const [panel, setPanel] = useState(null); // null | "save" | "saved" | "history"
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [s, h] = await Promise.all([
        apiClient.get(BASE, { params: { kind: "SAVED" } }),
        apiClient.get(BASE, { params: { kind: "HISTORY" } }),
      ]);
      setSaved(Array.isArray(s.data) ? s.data : []);
      setHistory(Array.isArray(h.data) ? h.data : []);
    } catch (e) {
      console.warn("Saved searches could not be loaded", e);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh, refreshKey]);

  const togglePanel = (p) => setPanel((cur) => (cur === p ? null : p));

  const openSave = () => {
    if (!getCurrentSearch()) {
      onMessage("Nothing to save yet. Fill in at least one search condition first.", "warning");
      return;
    }
    togglePanel("save");
  };

  const doSave = async () => {
    const current = getCurrentSearch();
    if (!current) {
      onMessage("Nothing to save yet. Fill in at least one search condition first.", "warning");
      return;
    }
    if (!name.trim()) {
      onMessage("Please enter a name for this search.", "warning");
      return;
    }
    try {
      setBusy(true);
      await apiClient.post(BASE, { name: name.trim(), searchType: current.searchType, criteria: current.criteria });
      setName("");
      setPanel("saved");
      onMessage("Search saved.", "success");
      refresh();
    } catch (e) {
      onMessage(errorText(e, "Could not save the search."), "error");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    try {
      await apiClient.delete(`${BASE}/${id}`);
      refresh();
    } catch (e) {
      onMessage(errorText(e, "Could not delete the search."), "error");
    }
  };

  const clearHistory = async () => {
    try {
      await apiClient.delete(`${BASE}/history`);
      refresh();
    } catch (e) {
      onMessage(errorText(e, "Could not clear recent searches."), "error");
    }
  };

  const renderList = (items, isHistory) =>
    items.length === 0 ? (
      <p style={{ fontSize: 13, color: "#64748b", margin: 0 }}>
        <AutoTranslate>{isHistory ? "No recent searches yet." : "You have no saved searches yet."}</AutoTranslate>
      </p>
    ) : (
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {items.map((item) => (
          <div
            key={item.id}
            style={{
              display: "flex",
              gap: 8,
              alignItems: "center",
              justifyContent: "space-between",
              background: "#fff",
              border: "1px solid #e2e8f0",
              borderRadius: 6,
              padding: "6px 10px",
            }}
          >
            <div style={{ minWidth: 0 }}>
              {!isHistory && <strong style={{ fontSize: 13 }}>{item.name} </strong>}
              <span
                style={{
                  fontSize: 11,
                  background: item.searchType === "ADVANCED" ? "#e0e7ff" : "#e2e8f0",
                  color: "#334155",
                  borderRadius: 10,
                  padding: "1px 8px",
                  marginRight: 6,
                }}
              >
                {item.searchType === "ADVANCED" ? "Advanced" : "Simple"}
              </span>
              <span style={{ fontSize: 12, color: "#475569", wordBreak: "break-word" }}>
                {describeSearch(item.searchType, item.criteria)}
              </span>
            </div>
            <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
              <button
                type="button"
                style={smallBtn("#4f46e5")}
                onClick={() => {
                  onLoad({ searchType: item.searchType, criteria: item.criteria });
                  setPanel(null);
                }}
              >
                Load
              </button>
              <button type="button" style={smallBtn("#dc2626")} onClick={() => remove(item.id)}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    );

  return (
    <div data-no-global-enter="true" style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" style={btn("#16a34a", panel === "save")} onClick={openSave}>
          <AutoTranslate>Save this search</AutoTranslate>
        </button>
        <button type="button" style={btn("#4f46e5", panel === "saved")} onClick={() => togglePanel("saved")}>
          <AutoTranslate>My saved searches</AutoTranslate> ({saved.length})
        </button>
        <button type="button" style={btn("#0f766e", panel === "history")} onClick={() => togglePanel("history")}>
          <AutoTranslate>Recent searches</AutoTranslate> ({history.length})
        </button>
      </div>

      {panel && (
        <div style={{ marginTop: 8, padding: 10, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8 }}>
          {panel === "save" && (
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <input
                type="text"
                placeholder="Name for this search"
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    doSave();
                  }
                }}
                style={{ padding: "6px 10px", border: "1px solid #cbd5e1", borderRadius: 6, height: 34, minWidth: 240, background: "#fff" }}
              />
              <button type="button" style={btn("#16a34a")} onClick={doSave} disabled={busy}>
                {busy ? "Saving..." : "Save"}
              </button>
              <button type="button" style={btn("#64748b")} onClick={() => setPanel(null)}>
                Cancel
              </button>
            </div>
          )}

          {panel === "saved" && renderList(saved, false)}

          {panel === "history" && (
            <>
              {history.length > 0 && (
                <div style={{ textAlign: "right", marginBottom: 6 }}>
                  <button type="button" style={smallBtn("#64748b")} onClick={clearHistory}>
                    Clear all
                  </button>
                </div>
              )}
              {renderList(history, true)}
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default SavedSearchBar;
