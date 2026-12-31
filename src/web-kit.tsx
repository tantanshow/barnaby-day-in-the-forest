// Plain web replacements for the page-host APIs used by the book.
import { useSyncExternalStore } from "react";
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
  const style: CSSProperties = {
    display: "block",
    width,
    height: height ?? "auto",
    aspectRatio: height === undefined ? ratio : undefined,
    objectFit: fit,
  };
  return <img src={src} alt={alt} style={style} decoding="async" />;
}
