import React from "react";
import { Pressable, StyleSheet, Text, View, type TextStyle, type ViewStyle } from "react-native";

export const C = {
  navy: "#1f2a5c", navyDeep: "#141c42", navySoft: "#2a376f", peace: "#2e9bda",
  peaceSoft: "#e6f4fc", ok: "#1f9d6b", okSoft: "#e4f6ee", warn: "#c77c0a",
  warnSoft: "#fdf3e1", bad: "#d13b3b", badSoft: "#fde9e9", bg: "#f4f6fb",
  fg: "#121a3a", card: "#ffffff", secondary: "#eef1f8", muted: "#eef1f7",
  mutedFg: "#5b6487", border: "#dfe3ee", input: "#d5dae8", ring: "#2e9bda",
};

export type Shift = {
  id: string; date: string; start: string; end: string; site: string; address: string;
  position: string; breakMinutes: number; status: "scheduled" | "open"; confirmation?: "pending" | "confirmed" | "declined";
  pay?: string; distance?: string; licence?: string;
};

export type ClockStatus = { active: boolean; site: string; serverTime?: string; outsideRadius?: boolean; photoRequiredAtClockOut?: boolean };

// Intentionally fail-closed until the authorized OnSite workforce endpoint and contract are supplied.
export interface OnSiteGateway {
  signIn(email: string, password: string): Promise<never>;
  loadShifts(): Promise<never>;
  clockIn(): Promise<never>;
  clockOut(): Promise<never>;
}
export const onsiteGateway: OnSiteGateway = {
  async signIn() { throw new Error("Live OnSite sign-in is not connected. Your credentials were not sent."); },
  async loadShifts() { throw new Error("Live OnSite shifts are not connected."); },
  async clockIn() { throw new Error("Live OnSite clock actions are not connected. Nothing was sent."); },
  async clockOut() { throw new Error("Live OnSite clock actions are not connected. Nothing was sent."); },
};

// Fictional, in-memory preview data only. Never persisted or submitted to an API.
export const previewShifts: Shift[] = [
  { id: "PREVIEW-01", date: "2026-12-02", start: "07:00", end: "15:00", site: "Riverside House", address: "South Bank, London", position: "Security Officer", breakMinutes: 30, status: "scheduled", confirmation: "pending", licence: "SIA Door Supervisor" },
  { id: "PREVIEW-02", date: "2026-12-04", start: "15:00", end: "23:00", site: "Market Square", address: "City of London", position: "Security Officer", breakMinutes: 30, status: "scheduled", confirmation: "confirmed" },
  { id: "PREVIEW-03", date: "2026-12-06", start: "08:00", end: "16:00", site: "Canal Yard", address: "Hackney, London", position: "Event Steward", breakMinutes: 30, status: "open", pay: "Est. £128", distance: "2.4 mi", licence: "SIA required" },
];

export const londonDate = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
export const dayLabel = (iso: string, options: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "Europe/London" }).format(new Date(Date.UTC(y, m - 1, d, 12)));
};
export const addDays = (iso: string, amount: number) => { const [y, m, d] = iso.split("-").map(Number); const date = new Date(Date.UTC(y, m - 1, d + amount, 12)); return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`; };
export const weekdayIndex = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay(); };
export const monthLabel = (iso: string) => dayLabel(iso, { month: "long", year: "numeric" });

export function Label({ children, color = C.mutedFg }: { children: React.ReactNode; color?: string }) {
  return <Text style={{ color, fontSize: 11, fontWeight: "700", letterSpacing: 1.25, textTransform: "uppercase" }}>{children}</Text>;
}
export function Notice({ title, children, tone = "blue" }: { title: string; children: React.ReactNode; tone?: "blue" | "amber" | "red" | "green" }) {
  const palette = tone === "amber" ? [C.warnSoft, C.warn] : tone === "red" ? [C.badSoft, C.bad] : tone === "green" ? [C.okSoft, C.ok] : [C.peaceSoft, C.navy];
  return <View style={[s.notice, { backgroundColor: palette[0], borderLeftColor: palette[1] }]}><Text style={{ color: palette[1], fontWeight: "800", marginBottom: 4 }}>{title}</Text><Text style={{ color: C.fg, lineHeight: 19, fontSize: 13 }}>{children}</Text></View>;
}
export function Button({ title, onPress, variant = "primary", disabled = false, style }: { title: string; onPress: () => void; variant?: "primary" | "outline" | "quiet" | "danger"; disabled?: boolean; style?: ViewStyle }) {
  const bg = variant === "primary" ? C.navy : variant === "danger" ? C.bad : "transparent";
  const fg = variant === "primary" || variant === "danger" ? "#fff" : C.navy;
  return <Pressable accessibilityRole="button" accessibilityLabel={title} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.button, { backgroundColor: bg, borderColor: variant === "outline" ? C.border : bg, opacity: disabled ? 0.48 : pressed ? 0.82 : 1 }, style]}><Text style={{ color: fg, fontWeight: "800", fontSize: 14 }}>{title}</Text></Pressable>;
}
export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) { return <View style={[s.card, style]}>{children}</View>; }
export function Body({ children, style }: { children: React.ReactNode; style?: TextStyle }) { return <Text style={[{ color: C.mutedFg, fontSize: 14, lineHeight: 21 }, style]}>{children}</Text>; }
export const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg }, scroll: { padding: 20, paddingBottom: 32, gap: 16 },
  card: { backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 16, padding: 16, gap: 12 },
  button: { minHeight: 48, borderWidth: 1, borderRadius: 12, alignItems: "center", justifyContent: "center", paddingHorizontal: 16, paddingVertical: 12 },
  notice: { borderLeftWidth: 4, borderRadius: 12, padding: 13, gap: 2 },
  field: { height: 50, borderWidth: 1, borderColor: C.input, borderRadius: 11, paddingHorizontal: 14, color: C.fg, backgroundColor: C.card, fontSize: 15 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
});
