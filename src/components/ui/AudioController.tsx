"use client";

import { memo, useState } from "react";
import { motion } from "framer-motion";

export default memo(function AudioController() {
  const [playing, setPlaying] = useState(false);

  const toggle = () => {
    setPlaying((p) => !p);
    // Howler integration can be wired here
  };

  return (
    <motion.button
      className="audio-toggle-btn"
      initial={{ opacity: 0, scale: 0 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 2, duration: 0.5 }}
      onClick={toggle}
      data-hover
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.9 }}
      style={{
        position: "absolute",
        top: 22,
        right: 22,
        width: 44,
        height: 44,
        borderRadius: "50%",
        background: "rgba(6,18,50,0.82)",
        border: `1px solid ${playing ? "rgba(6,182,212,0.6)" : "rgba(6,182,212,0.2)"}`,
        color: playing ? "#06b6d4" : "rgba(6,182,212,0.4)",
        fontSize: 18,
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxShadow: playing ? "0 0 20px rgba(6,182,212,0.3)" : "none",
        transition: "border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease",
        pointerEvents: "all",
        zIndex: 30,
      }}
      title={playing ? "Mute" : "Enable Sound"}
    >
      {playing ? "🔊" : "🔇"}
    </motion.button>
  );
});
