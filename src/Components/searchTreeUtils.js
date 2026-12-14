// Helpers shared by AdvancedSearchBuilder, SavedSearchBar and Search.jsx

let seq = 0;
export const uid = () => `n${Date.now().toString(36)}_${(seq++).toString(36)}`;

// main group + 3 levels of brackets (the server enforces the same limit)
export const MAX_DEPTH = 4;

export const FIELDS = [
  { key: "fileNo", label: "File No", kind: "text" },
  { key: "title", label: "Title", kind: "text" },
  { key: "subject", label: "Subject", kind: "text" },
  { key: "version", label: "Version", kind: "text" },
  { key: "category", label: "Category", kind: "id" },
  { key: "branch", label: "Branch", kind: "id" },
  { key: "department", label: "Department", kind: "id" },
  { key: "metadata", label: "Metadata", kind: "meta" },
];

export const OPS = {
  text: [
    { key: "contains", label: "contains" },
    { key: "notContains", label: "does not contain" },
    { key: "equals", label: "is exactly" },
    { key: "startsWith", label: "starts with" },
  ],
  id: [
    { key: "is", label: "is" },
    { key: "isNot", label: "is not" },
  ],
  meta: [
    { key: "contains", label: "contains" },
    { key: "equals", label: "is exactly" },
  ],
};

export const kindOf = (field) => FIELDS.find((f) => f.key === field)?.kind || "text";

export const newCondition = () => ({
  _id: uid(),
  type: "CONDITION",
  field: "title",
  op: "contains",
  value: "",
  metaKey: "",
  display: "",
});

export const newGroup = (logic = "AND") => ({
  _id: uid(),
  type: "GROUP",
  logic,
  children: [newCondition()],
});

// give every node an _id again (used when a saved search is loaded)
export const withIds = (node) => {
  if (!node) return newGroup("AND");
  if (node.type === "GROUP") {
    const children = (node.children || []).map(withIds);
    return { ...node, _id: uid(), children: children.length ? children : [newCondition()] };
  }
  return { ...node, _id: uid() };
};

// remove empty rows / empty brackets and the _id fields. Returns null if nothing is left.
export const cleanTree = (node) => {
  if (!node) return null;

  if (node.type === "GROUP") {
    const children = (node.children || []).map(cleanTree).filter(Boolean);
    if (children.length === 0) return null;
    return { type: "GROUP", logic: node.logic === "OR" ? "OR" : "AND", children };
  }

  const value = String(node.value ?? "").trim();
  const metaKey = String(node.metaKey ?? "").trim();
  if (!value) return null;
  if (node.field === "metadata" && !metaKey) return null;

  return {
    type: "CONDITION",
    field: node.field,
    op: node.op,
    value,
    metaKey: node.field === "metadata" ? metaKey : "",
    display: node.display || "",
  };
};

// "Title contains "manual" AND (Machine = "M1" OR Branch is Bhubaneswar)"
export const describeTree = (node, top = true) => {
  if (!node) return "";

  if (node.type === "GROUP") {
    const parts = (node.children || []).map((c) => describeTree(c, false)).filter(Boolean);
    if (parts.length === 0) return "";
    const text = parts.join(` ${node.logic === "OR" ? "OR" : "AND"} `);
    return !top && parts.length > 1 ? `(${text})` : text;
  }

  const field = FIELDS.find((f) => f.key === node.field);
  const opLabel = (OPS[field?.kind || "text"] || []).find((o) => o.key === node.op)?.label || node.op;

  if (node.field === "metadata") return `${node.metaKey} ${opLabel} "${node.value}"`;
  if (field?.kind === "id") return `${field.label} ${opLabel} ${node.display || node.value}`;
  return `${field?.label || node.field} ${opLabel} "${node.value}"`;
};

// one line of text for the saved / recent lists
export const describeSearch = (searchType, criteria) => {
  if (!criteria) return "";
  if (searchType === "ADVANCED") return describeTree(criteria);

  const labels = criteria.labels || {};
  const parts = [];
  if (criteria.fileNo) parts.push(`File No: ${criteria.fileNo}`);
  if (criteria.title) parts.push(`Title: ${criteria.title}`);
  if (criteria.subject) parts.push(`Subject: ${criteria.subject}`);
  if (criteria.version) parts.push(`Version: ${criteria.version}`);
  if (criteria.categoryId) parts.push(`Category: ${labels.categoryId || criteria.categoryId}`);
  if (criteria.branchId) parts.push(`Branch: ${labels.branchId || criteria.branchId}`);
  if (criteria.departmentId) parts.push(`Department: ${labels.departmentId || criteria.departmentId}`);
  (criteria.metadata || []).forEach((m) => parts.push(`${m.key} = ${m.value}`));
  return parts.join(", ");
};

// the server accepts at most 20 conditions
export const MAX_CONDITIONS = 20;

export const countConditions = (node) => {
  if (!node) return 0;
  if (node.type === "GROUP") return (node.children || []).reduce((n, c) => n + countConditions(c), 0);
  return 1;
};
