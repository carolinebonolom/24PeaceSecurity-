import React from "react";
import { ScrollView, Text } from "react-native";
import { Body,C,Label,Notice,s } from "@/src/features/onsite/shared";
export default function Requests(){return <ScrollView style={s.page} contentContainerStyle={s.scroll}><Label>Employee workspace</Label><Text style={{color:C.navy,fontSize:28,fontWeight:"900"}}>Requests</Text><Notice title="Not in this first build">The native rebuild starts with sign-in, shifts, and clock flows. Request lists and forms will be connected through the authorized workforce service.</Notice><Body>Shift pickup remains an office-approved request, not a reservation. Attendance exceptions are requests only and never clock actions.</Body></ScrollView>}
