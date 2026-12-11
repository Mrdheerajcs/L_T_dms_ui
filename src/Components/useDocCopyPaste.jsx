import React, { useEffect, useState } from "react";
import { SYSTEM_ADMIN, BRANCH_ADMIN } from "../API/apiConfig";
import AutoTranslate from "../i18n/AutoTranslate";
import DocContextMenu from "./DocContextMenu";
import PasteDialog from "./PasteDialog";
import { getClipboard, setClipboard, clearClipboard, subscribeClipboard, isArchivedDoc, archivedNotice } from "./docClipboard";

/**
 * Drop-in copy / cut / paste for ANY page that lists document records.
 *
 *   const cp = useDocCopyPaste({ selectedDocs, setSelectedDocs, refresh, showPopup, blocked });
 *
 *   selectedDocs     array of the ticked records (use [] if the page has no checkboxes)
 *   setSelectedDocs  setter for that array (use () => {} if none)
 *   refresh          function that reloads the list (e.g. fetchDocuments)
 *   showPopup        (message, type) => void   the page's own popup function
 *   blocked          true while another window of the page is open (so Ctrl+V is ignored)
 *
 * Returns:
 *   cp.bar                   JSX: yellow "Copied: ..." bar  -> put above the table
 *   cp.overlays              JSX: right-click menu + paste window -> put once anywhere inside the page
 *   cp.onRowContextMenu      (e, doc) => void   -> <tr onContextMenu={(e) => cp.onRowContextMenu(e, doc)}>
 *   cp.copyButton / cp.cutButton   JSX buttons for a toolbar (optional)
 */
export default function useDocCopyPaste({ selectedDocs = [], setSelectedDocs = () => {}, refresh, showPopup, blocked = false }) {
  const role = localStorage.getItem("role");
  const canMove = role === SYSTEM_ADMIN || role === BRANCH_ADMIN;

  const [clipboard, setClipboardState] = useState(getClipboard());
  const [pasteOpen, setPasteOpen] = useState(false);
  const [ctxMenu, setCtxMenu] = useState(null);

  useEffect(() => subscribeClipboard(() => setClipboardState(getClipboard())), []);

  const put = (mode, allDocs) => {
    if (!allDocs || allDocs.length === 0) return;
    if (mode === "MOVE" && !canMove) return showPopup("Only an admin or branch admin can move records.", "warning");
    // 🆕 archived records cannot be copied or moved: say so now, before the user goes to paste
    const archived = allDocs.filter(isArchivedDoc);
    const docs = allDocs.filter((d) => !isArchivedDoc(d));
    if (archived.length > 0) {
      showPopup(archivedNotice(archived), "warning");
      if (docs.length === 0) return;
    }
    setClipboard({
      mode,
      kind: "RECORDS",
      ids: docs.map((d) => d.id),
      label: docs.length === 1 ? `"${docs[0].title}"` : `${docs.length} records`,
    });
    if (archived.length === 0) {
      showPopup(
        mode === "MOVE"
          ? `${docs.length} record(s) cut. Open the destination page and choose Paste.`
          : `${docs.length} record(s) copied. Choose Paste here to place them.`,
        "success"
      );
    }
  };

  const putFolder = (doc) => {
    if (!doc?.categoryMaster?.id) return showPopup("This record has no category (folder).", "warning");
    setClipboard({
      mode: "COPY",
      kind: "FOLDER",
      folder: {
        categoryId: doc.categoryMaster.id,
        categoryName: doc.categoryMaster.name,
        branchId: doc.branchMaster?.id || null,
        departmentId: doc.departmentMaster?.id || null,
      },
      label: `folder "${doc.categoryMaster.name}" (all approved records)`,
    });
    showPopup("Folder copied. Choose Paste here to place a copy of every record in it.", "success");
  };

  const openPaste = () => {
    if (!clipboard) return showPopup("Nothing copied yet.", "warning");
    setPasteOpen(true);
  };

  const onDone = (result) => {
    if (result.mode === "MOVE") clearClipboard();
    if (refresh) refresh();
    showPopup(result.summary, result.failedCount > 0 ? "warning" : "success");
  };

  const targets = (doc) => (selectedDocs.some((d) => d.id === doc.id) ? selectedDocs : [doc]);

  const onRowContextMenu = (e, doc) => {
    e.preventDefault();
    if (!selectedDocs.some((d) => d.id === doc.id)) setSelectedDocs([doc]);
    setCtxMenu({ x: e.clientX, y: e.clientY, doc });
  };

  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const tag = (e.target?.tagName || "").toLowerCase();
      if (["input", "textarea", "select"].includes(tag) || e.target?.isContentEditable) return;
      if (pasteOpen || blocked) return;
      const key = e.key.toLowerCase();
      if (key === "c" || key === "x") {
        if (window.getSelection && window.getSelection().toString()) return;
        if (selectedDocs.length === 0) return;
        e.preventDefault();
        put(key === "x" ? "MOVE" : "COPY", selectedDocs);
      } else if (key === "v" && clipboard) {
        e.preventDefault();
        setPasteOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const btn = (bg) => ({
    background: bg, color: "#fff", border: "none", borderRadius: 8, padding: "0 16px",
    height: 40, width: "auto", cursor: "pointer", whiteSpace: "nowrap",
  });
  const small = (bg) => ({ ...btn(bg), borderRadius: 6, height: 32, padding: "0 14px", fontSize: 13 });

  const bar = clipboard ? (
    <div className="mb-3 p-3 rounded-lg flex items-center justify-between"
      style={{ background: "#fffbeb", border: "1px solid #fde68a" }}>
      <span style={{ fontSize: 14, color: "#92400e" }}>
        📋 <strong>{clipboard.mode === "MOVE" ? "Cut" : "Copied"}:</strong> {clipboard.label}
      </span>
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" onClick={openPaste} style={small("#4f46e5")}><AutoTranslate>Paste here…</AutoTranslate></button>
        <button type="button" onClick={clearClipboard} style={small("#64748b")}><AutoTranslate>Clear</AutoTranslate></button>
      </div>
    </div>
  ) : null;

  const overlays = (
    <>
      {ctxMenu && (
        <DocContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          onClose={() => setCtxMenu(null)}
          items={[
            { label: `Copy (${targets(ctxMenu.doc).length})`, onClick: () => put("COPY", targets(ctxMenu.doc)) },
            ...(canMove ? [{ label: `Cut (${targets(ctxMenu.doc).length})`, onClick: () => put("MOVE", targets(ctxMenu.doc)) }] : []),
            { label: "Paste here…", onClick: openPaste, disabled: !clipboard },
            { separator: true },
            { label: `Copy whole folder: ${ctxMenu.doc.categoryMaster?.name || "-"}`, onClick: () => putFolder(ctxMenu.doc), disabled: !ctxMenu.doc.categoryMaster },
          ]}
        />
      )}
      <PasteDialog open={pasteOpen} clipboard={clipboard} onClose={() => setPasteOpen(false)} onDone={onDone} />
    </>
  );

  const copyButton = (
    <button type="button" onClick={() => put("COPY", selectedDocs)} style={btn("#0f766e")}><AutoTranslate>Copy</AutoTranslate></button>
  );
  const cutButton = canMove ? (
    <button type="button" onClick={() => put("MOVE", selectedDocs)} style={btn("#b45309")}><AutoTranslate>Cut</AutoTranslate></button>
  ) : null;

  return { bar, overlays, onRowContextMenu, copyButton, cutButton, clipboard };
}