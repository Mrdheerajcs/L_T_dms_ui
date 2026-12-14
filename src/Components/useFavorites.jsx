import React, { useCallback, useEffect, useState } from "react";
import apiClient from "../API/apiClient";
import { API_HOST } from "../API/apiConfig";
import AutoTranslate from "../i18n/AutoTranslate";
import ClassificationDialog from "./ClassificationDialog";

/**
 * Drop-in Favorites (star) + Classifications (labels) for any list page.
 *
 *   const fav = useFavorites({ showPopup });
 *
 *   <th>{fav.headCell}</th>                         one new column header
 *   <td>{fav.cell(doc)}</td>                        one new cell per row  (star + label button)
 *   {fav.toolbar}                                   "Manage classifications" button
 *   {fav.overlays}                                  the classify window (put once in the page)
 *
 * Every user's stars and labels are private to that user.
 */
export default function useFavorites({ showPopup }) {
  const [favIds, setFavIds] = useState(new Set());
  const [classes, setClasses] = useState([]);
  const [links, setLinks] = useState({});          // headerId -> [classification ids]
  const [dialog, setDialog] = useState(null);      // { doc } | { doc: null } | null

  const refresh = useCallback(async () => {
    try {
      const [f, c, l] = await Promise.all([
        apiClient.get(`${API_HOST}/api/favorites/ids`),
        apiClient.get(`${API_HOST}/api/classifications`),
        apiClient.get(`${API_HOST}/api/classifications/links`),
      ]);
      setFavIds(new Set(Array.isArray(f.data) ? f.data : []));
      setClasses(Array.isArray(c.data) ? c.data : []);
      setLinks(l.data && typeof l.data === "object" ? l.data : {});
    } catch (e) {
      console.warn("Favorites could not be loaded", e);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const toggleStar = async (doc) => {
    const isFav = favIds.has(doc.id);
    try {
      if (isFav) await apiClient.patch(`${API_HOST}/api/favorites/${doc.id}/remove`);
      else await apiClient.post(`${API_HOST}/api/favorites/${doc.id}`);
      setFavIds((prev) => {
        const next = new Set(prev);
        if (isFav) next.delete(doc.id);
        else next.add(doc.id);
        return next;
      });
      showPopup(isFav ? "Removed from favorites." : "Added to favorites. Find it on your dashboard.", "success");
    } catch (e) {
      showPopup(e?.response?.data?.message || "Could not update favorites.", "error");
    }
  };

  const labelsOf = (doc) =>
    (links[doc.id] || []).map((id) => classes.find((c) => c.id === id)).filter(Boolean);

  const btn = {
    background: "transparent", border: "none", padding: 0, width: "auto", height: "auto",
    cursor: "pointer", fontSize: 18, lineHeight: 1,
  };

  const cell = (doc) => {
    const isFav = favIds.has(doc.id);
    const labels = labelsOf(doc);
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "center" }}>
        <button type="button" style={{ ...btn, color: isFav ? "#f59e0b" : "#94a3b8" }}
          title={isFav ? "Remove from favorites" : "Add to favorites"} onClick={() => toggleStar(doc)}>
          {isFav ? "★" : "☆"}
        </button>
        <button type="button" style={{ ...btn, fontSize: 15 }} title="Classify this record"
          onClick={() => setDialog({ doc })}>
          🏷
        </button>
        {labels.length > 0 && (
          <span style={{ display: "inline-flex", gap: 3 }} title={labels.map((l) => l.name).join(", ")}>
            {labels.slice(0, 4).map((l) => (
              <span key={l.id} style={{ width: 10, height: 10, borderRadius: "50%", background: l.color, display: "inline-block" }} />
            ))}
          </span>
        )}
      </div>
    );
  };

  const headCell = <AutoTranslate>Favorite</AutoTranslate>;

  const toolbar = (
    <button
      type="button"
      onClick={() => setDialog({ doc: null })}
      style={{
        background: "#7c3aed", color: "#fff", border: "none", borderRadius: 6, padding: "0 14px",
        height: 34, width: "auto", cursor: "pointer", fontSize: 13, whiteSpace: "nowrap", marginBottom: 12,
      }}
    >
      🏷 <AutoTranslate>Manage classifications</AutoTranslate>
    </button>
  );

  const overlays = (
    <ClassificationDialog
      open={!!dialog}
      doc={dialog?.doc || null}
      labelIds={dialog?.doc ? links[dialog.doc.id] || [] : []}
      onClose={() => setDialog(null)}
      onChanged={refresh}
      showPopup={showPopup}
    />
  );

  return { cell, headCell, toolbar, overlays, refresh, favIds };
}