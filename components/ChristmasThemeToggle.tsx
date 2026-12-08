"use client";

import { useEffect, useState } from "react";

export default function ChristmasThemeToggle() {
  const [isEnabled, setIsEnabled] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (isEnabled) {
      root.setAttribute("data-seasonal-theme", "christmas");
    } else {
      root.removeAttribute("data-seasonal-theme");
    }

    return () => root.removeAttribute("data-seasonal-theme");
  }, [isEnabled]);

  return (
    <button
      type="button"
      className="christmas-theme-toggle"
      aria-pressed={isEnabled}
      onClick={() => setIsEnabled((enabled) => !enabled)}
    >
      <span aria-hidden="true">❄</span>
      <span>Christmas {isEnabled ? "on" : "off"}</span>
    </button>
  );
}
