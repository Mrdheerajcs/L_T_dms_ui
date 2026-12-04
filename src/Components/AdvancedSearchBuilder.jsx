import React, { useEffect, useState } from "react";
import { PlusIcon, TrashIcon } from "@heroicons/react/24/solid";
import apiClient from "../API/apiClient";
import { API_HOST, DEPAETMENT_API } from "../API/apiConfig";
import AutoTranslate from "../i18n/AutoTranslate";
import {
  FIELDS,
  OPS,
  MAX_DEPTH,
  MAX_CONDITIONS,
  countConditions,
  kindOf,
  newCondition,
  newGroup,
  cleanTree,
  describeTree,
} from "./searchTreeUtils";

// Inline styles on purpose: the app's global button/input CSS would otherwise change their shape.
const S = {
  group: (depth) => ({
    border: "1px solid #cbd5e1",
    borderLeft: "4px solid #4f46e5",
    borderRadius: 8,
    padding: 12,
    marginTop: depth > 1 ? 10 : 0,
    background: depth % 2 === 1 ? "#ffffff" : "#f8fafc",
  }),
  row: { display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 8 },
  input: {
    padding: "6px 10px",
    border: "1px solid #cbd5e1",
    borderRadius: 6,
    minWidth: 140,
    background: "#fff",
    height: 36,
  },
  btn: (bg) => ({
    background: bg,
    color: "#fff",
    border: "none",
    borderRadius: 6,
    padding: "0 12px",
    height: 32,
    width: "auto",
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    fontSize: 13,
    whiteSpace: "nowrap",
  }),
  toggle: (active) => ({
    background: active ? "#4f46e5" : "#e2e8f0",
    color: active ? "#fff" : "#334155",
    border: "none",
    borderRadius: 6,
    padding: "0 12px",
    height: 30,
    width: "auto",
    cursor: "pointer",
    fontSize: 13,
    whiteSpace: "nowrap",
  }),
  iconBtn: {
    background: "#fee2e2",
    color: "#b91c1c",
    border: "none",
    borderRadius: 6,
    width: 32,
    height: 32,
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 0,
  },
};

const ConditionRow = ({ node, fields, lookups, onChange, onRemove }) => {
  const kind = kindOf(node.field);

  const setField = (field) =>
    onChange({ ...node, field, op: OPS[kindOf(field)][0].key, value: "", metaKey: "", display: "" });

  return (
    <div style={S.row}>
      <select style={S.input} value={node.field} onChange={(e) => setField(e.target.value)}>
        {fields.map((f) => (
          <option key={f.key} value={f.key}>{f.label}</option>
        ))}
      </select>

      {kind === "meta" && (
        <input
          style={S.input}
          placeholder="Key (e.g. Machine)"
          value={node.metaKey}
          onChange={(e) => onChange({ ...node, metaKey: e.target.value })}
        />
      )}

      <select style={S.input} value={node.op} onChange={(e) => onChange({ ...node, op: e.target.value })}>
        {OPS[kind].map((o) => (
          <option key={o.key} value={o.key}>{o.label}</option>
        ))}
      </select>

      {kind === "id" ? (
        <select
          style={S.input}
          value={node.value}
          onChange={(e) => {
            const opt = (lookups[node.field] || []).find((o) => String(o.id) === e.target.value);
            onChange({ ...node, value: e.target.value, display: opt?.name || "" });
          }}
        >
          <option value="">Select...</option>
          {(lookups[node.field] || []).map((o) => (
            <option key={o.id} value={String(o.id)}>{o.name}</option>
          ))}
        </select>
      ) : (
        <input
          style={S.input}
          placeholder="Value"
          maxLength={200}
          value={node.value}
          onChange={(e) => onChange({ ...node, value: e.target.value })}
        />
      )}

      <button type="button" style={S.iconBtn} title="Remove this condition" onClick={onRemove}>
        <TrashIcon style={{ width: 16, height: 16 }} />
      </button>
    </div>
  );
};

const GroupEditor = ({ node, depth, fields, lookups, canAdd, onChange, onRemove }) => {
  const setChild = (index, child) =>
    onChange({ ...node, children: node.children.map((c, i) => (i === index ? child : c)) });

  const removeChild = (index) => {
    const next = node.children.filter((_, i) => i !== index);
    if (next.length === 0) {
      if (onRemove) onRemove();                                   // empty bracket disappears
      else onChange({ ...node, children: [newCondition()] });     // main group keeps one empty row
      return;
    }
    onChange({ ...node, children: next });
  };

  return (
    <div style={S.group(depth)}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <span style={{ fontSize: 13, color: "#475569" }}>
          <AutoTranslate>Match</AutoTranslate>
        </span>
        <button type="button" style={S.toggle(node.logic !== "OR")} onClick={() => onChange({ ...node, logic: "AND" })}>
          ALL (AND)
        </button>
        <button type="button" style={S.toggle(node.logic === "OR")} onClick={() => onChange({ ...node, logic: "OR" })}>
          ANY (OR)
        </button>
        <span style={{ fontSize: 13, color: "#475569" }}>
          <AutoTranslate>of the following</AutoTranslate>
        </span>
        {onRemove && (
          <button type="button" style={{ ...S.iconBtn, marginLeft: "auto" }} title="Remove this bracket" onClick={onRemove}>
            <TrashIcon style={{ width: 16, height: 16 }} />
          </button>
        )}
      </div>

      {node.children.map((child, index) =>
        child.type === "GROUP" ? (
          <GroupEditor
            key={child._id}
            node={child}
            depth={depth + 1}
            fields={fields}
            lookups={lookups}
            canAdd={canAdd}
            onChange={(c) => setChild(index, c)}
            onRemove={() => removeChild(index)}
          />
        ) : (
          <ConditionRow
            key={child._id}
            node={child}
            fields={fields}
            lookups={lookups}
            onChange={(c) => setChild(index, c)}
            onRemove={() => removeChild(index)}
          />
        )
      )}

      <div style={{ ...S.row, marginTop: 12 }}>
        <button
          type="button"
          style={{ ...S.btn("#4f46e5"), opacity: canAdd ? 1 : 0.5 }}
          disabled={!canAdd}
          title={canAdd ? "" : `Maximum ${MAX_CONDITIONS} conditions`}
          onClick={() => onChange({ ...node, children: [...node.children, newCondition()] })}
        >
          <PlusIcon style={{ width: 14, height: 14 }} /> <AutoTranslate>Add condition</AutoTranslate>
        </button>
        {depth < MAX_DEPTH && (
          <button
            type="button"
            style={{ ...S.btn("#0f766e"), opacity: canAdd ? 1 : 0.5 }}
            disabled={!canAdd}
            onClick={() => onChange({ ...node, children: [...node.children, newGroup(node.logic === "OR" ? "AND" : "OR")] })}
          >
            <PlusIcon style={{ width: 14, height: 14 }} /> <AutoTranslate>Add brackets</AutoTranslate>
          </button>
        )}
      </div>
    </div>
  );
};

/**
 * Props:
 *   tree     - the current search tree (see searchTreeUtils.newGroup)
 *   onChange - called with the new tree
 */
const AdvancedSearchBuilder = ({ tree, onChange, isAdmin }) => {
  const [lookups, setLookups] = useState({ category: [], branch: [], department: [] });

  useEffect(() => {
    (async () => {
      try {
        const [c, b, d] = await Promise.all([
          apiClient.get(`${API_HOST}/CategoryMaster/findAll`),
          apiClient.get(`${API_HOST}/branchmaster/findAll`),
          apiClient.get(`${DEPAETMENT_API}/findAll`),
        ]);
        setLookups({ category: c.data || [], branch: b.data || [], department: d.data || [] });
      } catch (e) {
        console.error("Advanced search: could not load dropdown values", e);
      }
    })();
  }, []);

  // Branch / department are locked to the user's own for non-admins (the server enforces it too)
  const fields = isAdmin ? FIELDS : FIELDS.filter((f) => f.key !== "branch" && f.key !== "department");
  const canAdd = countConditions(tree) < MAX_CONDITIONS;
  const preview = describeTree(cleanTree(tree));

  return (
    <div data-no-global-enter="true">
      <GroupEditor node={tree} depth={1} fields={fields} lookups={lookups} canAdd={canAdd} onChange={onChange} />

      <p style={{ margin: "10px 0", fontSize: 13, color: "#475569" }}>
        <strong><AutoTranslate>Your search reads as:</AutoTranslate></strong>{" "}
        {preview || <em>(nothing yet - fill in at least one value)</em>}
      </p>
    </div>
  );
};

export default AdvancedSearchBuilder;
