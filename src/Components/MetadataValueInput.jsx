import React from "react";

export const METADATA_TYPES = [
  { value: "STRING", label: "String" },
  { value: "INTEGER", label: "Integer" },
  { value: "FLOAT", label: "Float" },
  { value: "DATE", label: "Date" },
];

/**
 * 🆕 The value box of a metadata row. It changes with the chosen type:
 *   STRING  -> text box
 *   INTEGER -> number box (whole numbers)
 *   FLOAT   -> number box (decimals)
 *   DATE    -> date picker (saved as yyyy-MM-dd)
 */
const MetadataValueInput = ({ type = "STRING", value, onChange, disabled, className, style }) => {
  const t = (type || "STRING").toUpperCase();
  const common = { value: value ?? "", disabled, className, style, placeholder: "Value" };

  if (t === "INTEGER") {
    return <input type="number" step="1" {...common} onChange={(e) => onChange(e.target.value)} />;
  }
  if (t === "FLOAT") {
    return <input type="number" step="any" {...common} onChange={(e) => onChange(e.target.value)} />;
  }
  if (t === "DATE") {
    return <input type="date" {...common} onChange={(e) => onChange(e.target.value)} />;
  }
  return <input type="text" {...common} onChange={(e) => onChange(e.target.value)} />;
};

export default MetadataValueInput;
