import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import apiClient from "../API/apiClient";
import { API_HOST, SYSTEM_ADMIN, BRANCH_ADMIN, DEPARTMENT_ADMIN } from "../API/apiConfig";
import AutoTranslate from "../i18n/AutoTranslate";
import ClassificationDialog from "./ClassificationDialog";

const small = (bg) => ({
  background: bg, color: "#fff", border: "none", borderRadius: 6, padding: "0 12px",
  height: 30, width: "auto", cursor: "pointer", fontSize: 12, whiteSpace: "nowrap",
});

const statusColor = { APPROVED: "#16a34a", REJECTED: "#dc2626", PENDING: "#d97706" };

/**
 * "My Favorites" card for the dashboard. Private to the logged-in user.
 * Props: none
 */
const FavoritesCard = () => {
  const navigate = useNavigate();
  const role = localStorage.getItem("role");
  const isManager = role === SYSTEM_ADMIN || role === BRANCH_ADMIN || role === DEPARTMENT_ADMIN;

  const [items, setItems] = useState([]);
  const [classes, setClasses] = useState([]);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [manage, setManage] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [f, c] = await Promise.all([
        apiClient.get(`${API_HOST}/api/favorites`, { params: filter ? { classificationId: filter } : {} }),
        apiClient.get(`${API_HOST}/api/classifications`),
      ]);
      setItems(Array.isArray(f.data) ? f.data : []);
      setClasses(Array.isArray(c.data) ? c.data : []);
    } catch (e) {
      console.warn("Favorites could not be loaded", e);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const unstar = async (headerId) => {
    try {
      await apiClient.patch(`${API_HOST}/api/favorites/${headerId}/remove`) /* 🆕 PATCH: soft delete */;
      setItems((prev) => prev.filter((i) => i.headerId !== headerId));
    } catch (e) {
      setMessage(e?.response?.data?.message || "Could not remove the favorite.");
    }
  };

  // open the page where this record lives
  const open = (item) => {
    const s = item.approvalStatus;
    let path;
    if (s === "APPROVED") path = isManager ? "/total-approved" : "/approvedDocs";
    else if (s === "REJECTED") path = isManager ? "/total-rejected" : "/rejectedDocs";
    else path = isManager ? "/approve-documents" : "/all-documents";
    navigate(`${path}?docId=${item.headerId}`);
  };

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        <h3 style={{ margin: 0 }}>
          <span style={{ color: "#f59e0b", marginRight: 6 }}>★</span>
          <AutoTranslate>My Favorites</AutoTranslate>
        </h3>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            style={{ padding: "4px 8px", border: "1px solid #cbd5e1", borderRadius: 6, height: 32, minWidth: 160 }}
          >
            <option value="">All classifications</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name} ({c.recordCount})</option>
            ))}
          </select>
          <button type="button" style={small("#7c3aed")} onClick={() => setManage(true)}>
            🏷 <AutoTranslate>Manage classifications</AutoTranslate>
          </button>
        </div>
      </div>

      {message && <p style={{ color: "#dc2626", fontSize: 13 }}>{message}</p>}

      {loading ? (
        <p style={{ fontSize: 13, color: "#64748b" }}>Loading...</p>
      ) : items.length === 0 ? (
        <p style={{ fontSize: 13, color: "#64748b", margin: 0 }}>
          <AutoTranslate>
            {filter
              ? "No favorites with this classification."
              : "No favorites yet. Click the ☆ star next to a document to add it here."}
          </AutoTranslate>
        </p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%" }}>
            <thead>
              <tr>
                <th></th>
                <th style={{ textAlign: "left" }}><AutoTranslate>Title</AutoTranslate></th>
                <th style={{ textAlign: "left" }}><AutoTranslate>File No</AutoTranslate></th>
                <th style={{ textAlign: "left" }}><AutoTranslate>Category</AutoTranslate></th>
                <th style={{ textAlign: "left" }}><AutoTranslate>Classifications</AutoTranslate></th>
                <th><AutoTranslate>Status</AutoTranslate></th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.headerId}>
                  <td style={{ textAlign: "center" }}>
                    <button type="button" title="Remove from favorites" onClick={() => unstar(i.headerId)}
                      style={{ background: "transparent", border: "none", color: "#f59e0b", fontSize: 18, cursor: "pointer", width: "auto", height: "auto", padding: 0 }}>
                      ★
                    </button>
                  </td>
                  <td>{i.title}</td>
                  <td>{i.fileNo}</td>
                  <td>{i.category || ""}</td>
                  <td>
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                      {i.labels.map((l) => (
                        <span key={l.id} style={{ background: l.color, color: "#fff", borderRadius: 12, padding: "1px 8px", fontSize: 11 }}>
                          {l.name}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td style={{ textAlign: "center" }}>
                    <span style={{ color: statusColor[i.approvalStatus] || "#334155", fontSize: 12, fontWeight: 600 }}>
                      {i.approvalStatus}
                    </span>
                  </td>
                  <td style={{ textAlign: "center" }}>
                    <button type="button" style={small("#4f46e5")} onClick={() => open(i)}>
                      <AutoTranslate>Open</AutoTranslate>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ClassificationDialog
        open={manage}
        doc={null}
        onClose={() => setManage(false)}
        onChanged={load}
        showPopup={(m) => setMessage(m)}
      />
    </div>
  );
};

export default FavoritesCard;