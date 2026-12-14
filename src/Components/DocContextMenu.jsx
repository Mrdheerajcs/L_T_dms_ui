import React, { useEffect, useRef } from "react";
import AutoTranslate from "../i18n/AutoTranslate";

/**
 * Right-click menu.
 * Props: x, y (screen position), items [{ label, onClick, disabled, danger }], onClose
 */
const DocContextMenu = ({ x, y, items, onClose }) => {
  const ref = useRef(null);

  useEffect(() => {
    const close = () => onClose();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("click", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  // keep the menu inside the screen
  const width = 260;
  const height = items.length * 38 + 12;
  const left = Math.min(x, window.innerWidth - width - 8);
  const top = Math.min(y, window.innerHeight - height - 8);

  return (
    <div
      ref={ref}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        position: "fixed",
        left,
        top,
        width,
        zIndex: 10000,
        background: "#fff",
        border: "1px solid #cbd5e1",
        borderRadius: 8,
        boxShadow: "0 8px 24px rgba(15,23,42,0.18)",
        padding: 6,
      }}
    >
      {items.map((item, i) =>
        item.separator ? (
          <div key={i} style={{ height: 1, background: "#e2e8f0", margin: "4px 0" }} />
        ) : (
          <button
            key={i}
            type="button"
            disabled={item.disabled}
            onClick={() => {
              onClose();
              item.onClick();
            }}
            style={{
              display: "block",
              width: "100%",
              textAlign: "left",
              background: "transparent",
              color: item.disabled ? "#94a3b8" : item.danger ? "#b91c1c" : "#0f172a",
              border: "none",
              borderRadius: 6,
              padding: "8px 10px",
              height: "auto",
              fontSize: 14,
              cursor: item.disabled ? "not-allowed" : "pointer",
            }}
            onMouseEnter={(e) => !item.disabled && (e.currentTarget.style.background = "#eef2ff")}
            onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
          >
            <AutoTranslate>{item.label}</AutoTranslate>
          </button>
        )
      )}
    </div>
  );
};

export default DocContextMenu;
