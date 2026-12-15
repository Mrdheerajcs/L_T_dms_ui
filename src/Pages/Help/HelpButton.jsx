
import React from "react";
import { useHelp } from "./HelpProvider";

const HelpButton = () => {

  const { setIsOpen } = useHelp();

  return (
    <button
      type="button"
      onClick={() => setIsOpen(true)}
      style={{
        position: "fixed",
        top: "65px",
        right: "25px",
        zIndex: 9999,
        background: "#2563eb",
        color: "#fff",
        border: "none",
        borderRadius: "30px",
        padding: "12px 22px",
        cursor: "pointer",
        fontWeight: "600",
        boxShadow: "0 3px 12px rgba(0,0,0,0.2)"
      }}
    >
      ? Help
    </button>
  );
};

export default HelpButton;
