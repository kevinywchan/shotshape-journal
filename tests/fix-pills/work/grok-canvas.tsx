// Test-only stand-in for the host's "grok/canvas" kit (light/dark tokens approximate the host).
import * as R from "react";
export const useState = R.useState, useEffect = R.useEffect, useMemo = R.useMemo, useRef = R.useRef, useCallback = R.useCallback, useReducer = R.useReducer, Fragment = R.Fragment;
export type ReactNode = R.ReactNode;
export type PointerEvent<T = Element> = R.PointerEvent<T>;
export type CSSProperties = R.CSSProperties;
type Theme = {
  kind: "light" | "dark";
  bg: { base: string; subtle: string; elevated: string };
  text: { primary: string; secondary: string; tertiary: string };
  border: { default: string; subtle: string };
  radius: { full: number; sm: number };
  font: { family: string; label: { fontSize: number; lineHeight: string } };
  weight: { medium: number };
};
const light: Theme = { kind: "light", bg: { base: "#ffffff", subtle: "#f4f4f5", elevated: "#ffffff" }, text: { primary: "#0a0a0a", secondary: "#52525b", tertiary: "#8b8b94" }, border: { default: "#d4d4d8", subtle: "#ececef" }, radius: { full: 999, sm: 6 }, font: { family: "Inter, system-ui, sans-serif", label: { fontSize: 13, lineHeight: "18px" } }, weight: { medium: 500 } };
const dark: Theme = { kind: "dark", bg: { base: "#0b0b0c", subtle: "#18181b", elevated: "#1f1f23" }, text: { primary: "#fafafa", secondary: "#a1a1aa", tertiary: "#71717a" }, border: { default: "#3f3f46", subtle: "#27272a" }, radius: { full: 999, sm: 6 }, font: { family: "Inter, system-ui, sans-serif", label: { fontSize: 13, lineHeight: "18px" } }, weight: { medium: 500 } };
export function useGrokTheme(): Theme { return (globalThis as any).__THEME === "dark" ? dark : light; }
export function Page(p: { title?: string; width?: string; palette?: string[]; summary?: string; children?: R.ReactNode }) {
  const t = useGrokTheme();
  return <div style={{ background: t.bg.base, color: t.text.primary, fontFamily: t.font.family, padding: 16, minHeight: "100vh", boxSizing: "border-box" }}><h1 style={{ fontSize: 22, margin: "0 0 12px" }}>{p.title}</h1>{p.children}</div>;
}
export function Section(p: { heading?: string; children?: R.ReactNode }) {
  return <section style={{ margin: "0 0 20px" }}>{p.heading ? <h2 style={{ fontSize: 16 }}>{p.heading}</h2> : null}{p.children}</section>;
}
export function Text(p: { children?: R.ReactNode }) { return <p style={{ fontSize: 14 }}>{p.children}</p>; }
export function Grid(p: { columns?: number; plain?: boolean; children?: R.ReactNode }) { return <div style={{ display: "grid", gridTemplateColumns: `repeat(${p.columns ?? 1}, minmax(0,1fr))`, gap: 8 }}>{p.children}</div>; }
