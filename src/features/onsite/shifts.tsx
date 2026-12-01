import React, { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { trpc } from "@/lib/trpc";
import { addDays, Body, Button, C, Card, dayLabel, Label, londonDate, monthLabel, Notice, s, weekdayIndex } from "./shared";

const dateAtStart = (iso: string) => { const [year, month, day] = iso.split("-").map(Number); return new Date(year, month - 1, day); };
const when = (value: Date | string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "Europe/London" }).format(new Date(value));

export default function ShiftsScreen() {
  const today = londonDate(new Date());
  const weekStart = addDays(today, -weekdayIndex(today));
  const [tab, setTab] = useState<"mine" | "open">("mine");
  const [selected, setSelected] = useState(today);
  const [anchor, setAnchor] = useState(weekStart);
  const [monthMode, setMonthMode] = useState(false);
  const [declineId, setDeclineId] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [pickupAttempts, setPickupAttempts] = useState<Set<number>>(() => new Set());
  const [declineAttempts, setDeclineAttempts] = useState<Set<number>>(() => new Set());
  const from = dateAtStart(anchor); const to = new Date(from); to.setDate(to.getDate() + 32); to.setMilliseconds(to.getMilliseconds() - 1);
  const mine = trpc.workforce.shifts.mine.useQuery({ from, to });
  const open = trpc.workforce.shifts.open.useQuery({ from, to });
  const utils = trpc.useUtils();
  const pickup = trpc.workforce.shifts.requestPickup.useMutation({ retry: false });
  const decline = trpc.workforce.shifts.requestDecline.useMutation({ retry: false });
  const query = tab === "mine" ? mine : open;
  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(anchor, index)), [anchor]);
  const rows = (query.data ?? []).filter(({ shift }) => { const day = londonDate(new Date(shift.startsAt)); return monthMode ? day.slice(0, 7) === selected.slice(0, 7) : day === selected; });
  const changeDay = (delta: number) => { const next = addDays(selected, delta); setSelected(next); setAnchor(addDays(next, -weekdayIndex(next))); };
  const refresh = async () => { await Promise.all([utils.workforce.shifts.mine.invalidate(), utils.workforce.shifts.open.invalidate()]); };
  const requestPickup = async (shiftId: number) => {
    if (pickupAttempts.has(shiftId)) return;
    setPickupAttempts(previous => new Set(previous).add(shiftId));
    try { const result = await pickup.mutateAsync({ shiftId }); Alert.alert("Request submitted", result.message); await refresh(); }
    catch { Alert.alert("Request not submitted", "We couldn’t submit this request. Check your connection and current shift availability before trying again."); }
  };
  const requestDecline = async () => {
    if (declineId === null || !reason.trim()) { Alert.alert("Reason required", "Enter a reason before requesting to decline this shift."); return; }
    const shiftId = declineId;
    if (declineAttempts.has(shiftId)) return;
    setDeclineAttempts(previous => new Set(previous).add(shiftId));
    try { await decline.mutateAsync({ shiftId, reason: reason.trim() }); setDeclineId(null); setReason(""); Alert.alert("Request submitted", "Your decline request is pending office review."); await refresh(); }
    catch { Alert.alert("Request not submitted", "We couldn’t submit this request. Check your connection and shift status before trying again."); }
  };
  return <ScrollView style={s.page} contentContainerStyle={s.scroll}>
    <View style={{ gap: 5 }}><Label>Roster · Europe/London</Label><Text style={{ color: C.navy, fontSize: 28, fontWeight: "900" }}>Shifts</Text><Body>Review your assignments and available work.</Body></View>
    <View style={{ flexDirection: "row", padding: 4, borderRadius: 13, backgroundColor: C.secondary }}>{([['mine','My shifts'],['open','Open shifts']] as const).map(([key,label]) => <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: tab === key }} onPress={() => setTab(key)} style={{ flex: 1, minHeight: 44, justifyContent: "center", alignItems: "center", borderRadius: 10, backgroundColor: tab === key ? "white" : "transparent" }}><Text style={{ color: tab === key ? C.navy : C.mutedFg, fontWeight: "800" }}>{label}</Text></Pressable>)}</View>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Pressable accessibilityLabel="Previous week" onPress={() => changeDay(-7)} style={{ padding: 10 }}><Text style={{ color: C.navy, fontSize: 19 }}>‹</Text></Pressable><Text style={{ color: C.fg, fontWeight: "800", fontSize: 16 }}>{monthLabel(selected)}</Text><Pressable accessibilityLabel="Next week" onPress={() => changeDay(7)} style={{ padding: 10 }}><Text style={{ color: C.navy, fontSize: 19 }}>›</Text></Pressable></View>
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 4 }}>{days.map(day => <Pressable key={day} accessibilityRole="button" accessibilityState={{ selected: selected === day }} onPress={() => setSelected(day)} style={{ flex: 1, minHeight: 58, borderRadius: 12, backgroundColor: selected === day ? C.navy : "white", borderWidth: 1, borderColor: selected === day ? C.navy : C.border, alignItems: "center", justifyContent: "center", gap: 4 }}><Text style={{ color: selected === day ? "white" : C.mutedFg, fontSize: 11, fontWeight: "700" }}>{dayLabel(day,{weekday:"short"})}</Text><Text style={{ color: selected === day ? "white" : C.fg, fontWeight: "800" }}>{Number(day.slice(-2))}</Text></Pressable>)}</View>
    <Pressable accessibilityRole="button" onPress={() => setMonthMode(value => !value)}><Text style={{ color: C.navy, textAlign: "center", fontWeight: "700" }}>{monthMode ? "Show selected day" : "Show this month’s shifts"}</Text></Pressable>
    {query.isLoading ? <Card><Body>Loading {tab === "mine" ? "your shifts" : "open shifts"}…</Body></Card> : query.isError ? <Card><Notice title="Shifts unavailable" tone="red">We couldn’t load shifts from the workforce service. Check your connection and refresh the screen.</Notice><Button title="Retry loading" variant="outline" onPress={() => { void query.refetch(); }} /></Card> : null}
    {declineId !== null ? <Card><Text style={{ color: C.fg, fontSize: 16, fontWeight: "800" }}>Request to decline shift</Text><Body>This sends a request for office review; it does not directly change your assignment.</Body><TextInput multiline maxLength={500} value={reason} onChangeText={setReason} placeholder="Add a reason" placeholderTextColor={C.mutedFg} style={[s.field,{height:90,textAlignVertical:"top",paddingTop:12}]} /><Text style={{ color: C.mutedFg, textAlign: "right", fontSize: 12 }}>{reason.length}/500</Text>{declineId !== null && declineAttempts.has(declineId) ? <Notice title="Request outcome unknown" tone="amber">This request was attempted once. Do not send it again; contact your office to confirm its status.</Notice> : null}<View style={{ flexDirection: "row", gap: 8 }}><Button title="Close" variant="outline" onPress={() => setDeclineId(null)} style={{ flex: 1 }} /><Button title={decline.isPending ? "Submitting…" : declineAttempts.has(declineId ?? -1) ? "Already attempted" : "Send request"} onPress={requestDecline} disabled={!reason.trim() || decline.isPending || declineAttempts.has(declineId ?? -1)} style={{ flex: 1 }} /></View></Card> : null}
    {!query.isLoading && !query.isError && rows.length === 0 ? <Card><Text style={{ color: C.fg, fontWeight: "800" }}>No {tab === "mine" ? "assigned" : "open"} shifts for this {monthMode ? "month" : "day"}</Text><Body>Try another date using the arrows or select another day above.</Body></Card> : null}
    {!query.isLoading && !query.isError && rows.map(({ shift, site }) => {
      const isOpen = shift.status === "open";
      return <Card key={shift.id} style={{ padding: 0, overflow: "hidden", gap: 0 }}><View style={{ flexDirection: "row" }}><View style={{ width: 4, backgroundColor: isOpen ? C.peace : C.navy }} /><View style={{ flex: 1, padding: 15, gap: 9 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}><Label color={isOpen ? C.peace : C.navy}>{isOpen ? "Open shift" : shift.confirmationStatus === "pending" ? "Awaiting your reply" : shift.confirmationStatus}</Label><Text style={{ color: C.mutedFg, fontSize: 11, fontWeight: "700" }}>SHIFT {shift.id}</Text></View>
        <Text style={{ color: C.fg, fontSize: 18, fontWeight: "800" }}>{site.name}</Text><Body>{site.address}</Body>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}><Pill text={`${when(shift.startsAt,{hour:"2-digit",minute:"2-digit"})}–${when(shift.endsAt,{hour:"2-digit",minute:"2-digit"})}`} /><Pill text={`${shift.breakMinutes} min break`} /><Pill text={shift.position} /></View>
        {shift.requiredLicence ? <Body style={{ fontSize: 12 }}>Licence: {shift.requiredLicence}</Body> : null}
        {isOpen ? <><Notice title="Request, not a reservation">Office approval is required before this shift is assigned.</Notice>{pickupAttempts.has(shift.id) ? <Notice title="Request attempted" tone="amber">This request was submitted or may still be processing. Contact your office to confirm its status; do not submit again.</Notice> : <Button title={pickup.isPending ? "Submitting…" : "Request this shift"} variant="outline" disabled={pickup.isPending} onPress={() => void requestPickup(shift.id)} />}</> : shift.confirmationStatus === "pending" ? <Button title="Request to decline" variant="outline" onPress={() => { setDeclineId(shift.id); setReason(""); }} /> : null}
      </View></View></Card>;
    })}
    <View style={{ gap: 6 }}><Label>Other requests</Label><Body>Shift swaps and leave requests are not available here yet. No employee confirmation action is available.</Body></View>
  </ScrollView>;
}
function Pill({ text }: { text: string }) { return <View style={{ borderRadius: 99, backgroundColor: C.secondary, paddingHorizontal: 10, paddingVertical: 6 }}><Text style={{ color: C.navySoft, fontSize: 11, fontWeight: "700" }}>{text}</Text></View>; }
