"use client";

import { useEffect, useState } from "react";

type Theme = "light" | "dark";

/**
 * Light/dark toggle.
 *
 * The actual first-paint theme is applied by the inline script in
 * app/layout.tsx before React hydrates, so there's no flash. This
 * component only reflects and changes it.
 *
 * Preference lives in localStorage under "dsv-theme". With nothing
 * stored we follow the OS setting and keep following it, so someone
 * whose laptop flips to dark at sunset comes along for the ride until
 * they make an explicit choice.
 */
export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");

    // Follow the OS while the user has no explicit preference
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => {
      if (localStorage.getItem("dsv-theme")) return;
      const next: Theme = e.matches ? "dark" : "light";
      document.documentElement.classList.toggle("dark", next === "dark");
      setTheme(next);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    const root = document.documentElement;

    // Brief transition class so colours cross-fade instead of snapping
    root.classList.add("theme-transition");
    root.classList.toggle("dark", next === "dark");
    localStorage.setItem("dsv-theme", next);
    setTheme(next);
    window.setTimeout(() => root.classList.remove("theme-transition"), 220);
  }

  // Render a placeholder until mounted — the server can't know the theme,
  // and guessing would flash the wrong icon.
  if (!mounted) {
    return <div className="w-9 h-9 shrink-0" aria-hidden="true" />;
  }

  const isDark = theme === "dark";
  return (
    <button
      onClick={toggle}
      className="w-9 h-9 shrink-0 rounded-full border-[1.5px] border-graphite bg-paper text-graphite flex items-center justify-center text-base hover:bg-cream transition-colors"
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
    >
      {isDark ? "☀️" : "🌙"}
    </button>
  );
}
