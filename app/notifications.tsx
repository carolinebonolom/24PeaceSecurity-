import React from "react";
import { ScrollView, Text } from "react-native";
import { Body,C,Label,Notice,s } from "@/src/features/onsite/shared";
export default function Notifications(){return <ScrollView style={s.page} contentContainerStyle={s.scroll}><Label>OnSite</Label><Text style={{color:C.navy,fontSize:26,fontWeight:"900"}}>Notifications</Text><Notice title="Workforce service unavailable">Notifications are user-scoped and cannot be loaded without an authenticated OnSite session.</Notice><Body>Native push delivery is not configured in this build.</Body></ScrollView>}
