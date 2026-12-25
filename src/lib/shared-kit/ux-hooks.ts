/**
 * 全站共用无样式交互 Hook 模块（SM-06）
 * 仅提供 Esc 关闭、横向标签安全滚动（绝不调 scrollIntoView）与一键复制状态反馈，不含任何样式或布局。
 */

import { useCallback, useEffect, useState, type RefObject } from "react";

export function useEscapeKey(active: boolean, onClose: () => void): void {
  useEffect(() => {
    if (!active) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [active, onClose]);
}

export function useSafeHorizontalScroll(
  containerRef: RefObject<HTMLElement | null>,
  activeKey: string
): void {
  useEffect(() => {
    const nav = containerRef.current;
    if (!nav) return;
    const activeEl = nav.querySelector<HTMLElement>(`[data-tab-key="${CSS.escape(activeKey)}"]`);
    if (!activeEl) return;
    const navRect = nav.getBoundingClientRect();
    const itemRect = activeEl.getBoundingClientRect();
    const offset = itemRect.left - navRect.left + nav.scrollLeft;
    const targetLeft = Math.max(0, offset - (navRect.width - itemRect.width) / 2);
    nav.scrollTo({ left: targetLeft, behavior: "auto" });
  }, [containerRef, activeKey]);
}

export function useCopyFeedback(timeoutMs = 1800) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyText = useCallback(
    async (text: string, key = "default") => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedKey(key);
        window.setTimeout(() => {
          setCopiedKey((prev) => (prev === key ? null : prev));
        }, timeoutMs);
        return true;
      } catch {
        return false;
      }
    },
    [timeoutMs]
  );
  return { copiedKey, copyText };
}
