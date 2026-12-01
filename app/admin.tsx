import React from "react";
import { ScrollView, Text, View } from "react-native";
import { Body, C, Card, Label, Notice, s } from "@/src/features/onsite/shared";

export default function AdminPlaceholderScreen() {
  return <ScrollView style={s.page} contentContainerStyle={s.scroll}>
    <View style={{ gap: 5 }}><Label>OnSite workforce</Label><Text style={{ color: C.navy, fontSize: 28, fontWeight: "900" }}>Admin</Text><Body>Administrator access is connected to the workforce API.</Body></View>
    <Notice title="Admin API connected">Workforce administrator procedures are available. There is no administrator UI yet.</Notice>
    <Card><Text style={{ color: C.fg, fontSize: 17, fontWeight: "800" }}>Administration tools</Text><Body>Staff, sites, shifts and request management are not exposed in this app yet.</Body></Card>
  </ScrollView>;
}
