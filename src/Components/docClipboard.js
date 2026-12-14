// Tiny "clipboard" for records / folders. Kept in sessionStorage so it survives
// going from one page to another (Approved page -> All Documents) in the same tab.
// Nothing is sent to the server until the user pastes.

const KEY = "dms.docClipboard";
const EVENT = "dms-doc-clipboard-changed";

export const getClipboard = () => {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
};

/**
 * { mode: "COPY" | "MOVE",
 *   kind: "RECORDS" | "FOLDER",
 *   ids: [headerId...]                       (RECORDS)
 *   folder: { categoryId, categoryName, branchId, departmentId }   (FOLDER)
 *   label: "3 records" | "folder Invoices" }
 */
export const setClipboard = (value) => {
  try {
    if (value) sessionStorage.setItem(KEY, JSON.stringify(value));
    else sessionStorage.removeItem(KEY);
  } catch (e) {
    /* storage blocked: the clipboard just will not survive a page change */
  }
  window.dispatchEvent(new Event(EVENT));
};

export const clearClipboard = () => setClipboard(null);

export const subscribeClipboard = (fn) => {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
};

// 🆕 true when the record has an archived file (archived files cannot be copied or moved).
// Files in the trash are ignored, same as on the server.
export const isArchivedDoc = (doc) =>
  !!doc?.ltoArchived ||
  (doc?.documentDetails || []).some(
    (d) =>
      !d.isDeleted &&
      (d.archive === true || d.ltoArchived === true || String(d.path || "").trim().startsWith("ARCHIVED:"))
  );

export const archivedNotice = (docs) =>
  docs.length === 1
    ? `"${docs[0].title}" is archived. Archived records cannot be copied or moved. Restore it first.`
    : `${docs.length} archived record(s) cannot be copied or moved and were left out: ${docs
        .slice(0, 3)
        .map((d) => `"${d.title}"`)
        .join(", ")}${docs.length > 3 ? "..." : ""}. Restore them first.`;