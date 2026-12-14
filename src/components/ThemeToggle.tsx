"use client";

import { useEffect, useState } from "react";
import { IconMoon, IconSun } from "./Icons";

type Theme = "light" | "dark";

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem("kasku-theme");
    const initial: Theme =
      stored === "dark" || stored === "light"
        ? stored
        : window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
    document.documentElement.setAttribute("data-theme", initial);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(initial);
    setMounted(true);
  }, []);

  function toggleTheme() {
    const next: Theme = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    window.localStorage.setItem("kasku-theme", next);
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={
        mounted && theme === "dark"
          ? "Ganti ke mode terang"
          : "Ganti ke mode gelap"
      }
      className="inline-flex min-h-11 items-center gap-2 rounded-[var(--btn-radius)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
    >
      {mounted && theme === "dark" ? (
        <>
          <IconSun className="h-4 w-4" />
          <span className="hidden sm:inline">Terang</span>
        </>
      ) : (
        <>
          <IconMoon className="h-4 w-4" />
          <span className="hidden sm:inline">Gelap</span>
        </>
      )}
    </button>
  );
}
