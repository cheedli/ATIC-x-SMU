/**
 * Two-key sequence shortcuts (vim-style): press `g`, then `p` / `l` / `i` / `a`
 * to navigate. We listen at the document level and gate by `data-no-shortcuts`
 * so input fields aren't hijacked. The companion `?` and `⌘K` are handled by
 * their own components.
 *
 * Mounts once via App.tsx.
 */
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";

const NAV_MAP: Record<string, string> = {
  p: "/app",
  l: "/app/lighthouse",
  i: "/app/inbox",
  a: "/app/audit",
  s: "/app/stress",
};

export function GlobalShortcuts() {
  const navigate = useNavigate();
  const pendingG = useRef<number | null>(null);

  useEffect(() => {
    function isTyping(target: EventTarget | null): boolean {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName.toLowerCase();
      return (
        tag === "input" ||
        tag === "textarea" ||
        target.isContentEditable
      );
    }

    function onKey(e: KeyboardEvent) {
      if (isTyping(e.target)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "g") {
        if (pendingG.current) {
          window.clearTimeout(pendingG.current);
        }
        pendingG.current = window.setTimeout(() => {
          pendingG.current = null;
        }, 900);
        return;
      }
      if (pendingG.current && key in NAV_MAP) {
        window.clearTimeout(pendingG.current);
        pendingG.current = null;
        e.preventDefault();
        navigate(NAV_MAP[key]);
      }
    }

    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (pendingG.current) window.clearTimeout(pendingG.current);
    };
  }, [navigate]);

  return null;
}
