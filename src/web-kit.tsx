// Plain web replacements for the page-host APIs used by the book.
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { CSSProperties } from "react";

export { useEffect, useState, useMemo, useRef, useCallback, useReducer, useLayoutEffect } from "react";
export type { CSSProperties, ReactNode, Dispatch, SetStateAction } from "react";

const QUERY = "(prefers-color-scheme: dark)";

function subscribe(cb: () => void) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function readKind(): "light" | "dark" {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return "light";
  return window.matchMedia(QUERY).matches ? "dark" : "light";
}

/** Follows the browser or operating system color scheme. */
export function useColorScheme(): { kind: "light" | "dark" } {
  const kind = useSyncExternalStore(subscribe, readKind, () => "light" as const);
  return { kind };
}

// Character groups in the 1152 × 864 illustrations, including companions.
const ART_FOCUS: Record<string, { side: "left" | "right"; box: [number, number, number, number] }> = {
  "images/cover.webp": { side: "left", box: [64, 298, 594, 664] },
  "images/morning.webp": { side: "right", box: [608, 200, 1022, 682] },
  "images/midday.webp": { side: "left", box: [62, 268, 576, 703] },
  "images/afternoon.webp": { side: "right", box: [642, 195, 1066, 730] },
  "images/evening.webp": { side: "left", box: [84, 208, 572, 676] },
  "images/bedtime.webp": { side: "right", box: [612, 30, 990, 770] },
};
type FitResult = { fit: "cover" | "contain" | "fill"; position: string };

function safeCover(w: number, h: number, art: { side: "left" | "right"; box: [number, number, number, number] }): FitResult {
  const side = art.side === "left" ? 0 : 100;
  const fallback: FitResult = { fit: "contain", position: "50% 50%" };
  if (w <= 0 || h <= 0) return fallback;
  const scale = Math.max(w / 1152, h / 864);
  const rw = 1152 * scale;
  const rh = 864 * scale;
  const pad = 4;

  function axis(size: number, rendered: number, start: number, end: number, preferred: number): number | null {
    const diff = rendered - size;
    if (diff <= 0.5) return 50;
    // Allowed object-position percentages, nearest to the preferred position.
    const min = Math.max(0, ((end * rendered - size + pad) / diff) * 100);
    const max = Math.min(100, ((start * rendered - pad) / diff) * 100);
    if (min > max) return null;
    return Math.min(max, Math.max(min, preferred));
  }

  const [x0, y0, x1, y1] = art.box;
  const cy = (y0 + y1) / 2 / 864;
  const preferredY = rh > h ? Math.max(0, Math.min(100, ((cy * rh - h / 2) / (rh - h)) * 100)) : 50;
  const x = axis(w, rw, x0 / 1152, x1 / 1152, side);
  const y = axis(h, rh, y0 / 864, y1 / 864, preferredY);
  if (x === null || y === null) return fallback;
  return { fit: "cover", position: x.toFixed(2) + "% " + y.toFixed(2) + "%" };
}

export function Image({
  src,
  alt,
  ratio,
  fit = "cover",
  width = "100%",
  height,
}: {
  src: string;
  alt: string;
  ratio?: string;
  fit?: "cover" | "contain" | "fill";
  width?: string | number;
  height?: number | string;
}) {
  const ref = useRef<HTMLImageElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const art = fit === "cover" && height !== undefined ? ART_FOCUS[src] : undefined;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !art) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setSize((prev) => (prev && prev.w === w && prev.h === h ? prev : { w, h }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [art, height, width]);

  const result: FitResult | null = art
    ? size ? safeCover(size.w, size.h, art) : { fit: "contain", position: "50% 50%" }
    : null;

  const style: CSSProperties = {
    display: "block",
    width,
    height: height ?? "auto",
    aspectRatio: height === undefined ? ratio : undefined,
    objectFit: result ? result.fit : fit,
  };
  if (result) {
    style.objectPosition = result.position;
    if (result.fit === "contain") {
      style.backgroundColor = src === "images/bedtime.webp" ? "#E2D3B5" : "#F2E0B8";
    }
  }
  return <img ref={ref} src={src} alt={alt} style={style} decoding="async" />;
}
