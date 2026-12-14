import React, { useState } from "react";
import { API_HOST } from "../API/apiConfig";
import apiClient from "../API/apiClient";

/**
 * Small button for ADMIN. Put it on any list/modal that shows an approved document.
 *
 * Usage:
 *   <PublishToOperatorsButton
 *      headerId={doc.id}
 *      published={doc.operatorManual}      // true/false (if your list API returns it; otherwise leave undefined)
 *      onDone={(nowPublished) => refreshList()}
 *      onMessage={(msg, type) => showPopup(msg, type)} />
 *
 * Show it only for admin, e.g. {localStorage.getItem("roleName") === "ADMIN" && <PublishToOperatorsButton .../>}
 * (the server checks the role again, so hiding it is only for looks)
 */
const PublishToOperatorsButton = ({ headerId, published = false, onDone, onMessage }) => {
  const [busy, setBusy] = useState(false);
  const [isPublished, setIsPublished] = useState(!!published);

  const toggle = async () => {
    setBusy(true);
    try {
      const action = isPublished ? "unpublish" : "publish";
      await apiClient.post(`${API_HOST}/manuals/${headerId}/${action}`);
      setIsPublished(!isPublished);
      onMessage?.(isPublished ? "Removed from Operator Manuals" : "Published to Operator Manuals", "success");
      onDone?.(!isPublished);
    } catch (e) {
      onMessage?.(e?.response?.data?.message || "Action failed", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      disabled={busy}
      onClick={toggle}
      title={isPublished ? "Remove from Operator Manuals" : "Publish to Operator Manuals"}
      className="whitespace-nowrap rounded-lg text-white text-sm font-medium px-3 h-10 disabled:opacity-60"
      style={{
        background: isPublished ? "#dc2626" : "#16a34a",
        color: "#fff",
        whiteSpace: "nowrap",
        marginRight: 8,
        width: "auto",
        minWidth: 90,
        height: 40,
        padding: "0 14px",
        borderRadius: 8,
        flexShrink: 0,
      }}
    >
      {busy ? "..." : isPublished ? "Unpublish" : "Publish"}
    </button>
  );
};

export default PublishToOperatorsButton;