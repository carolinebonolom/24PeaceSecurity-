import React from "react";
import { ScrollView, Text } from "react-native";
import { Body,C,Label,Notice,s } from "@/src/features/onsite/shared";
export default function Profile(){return <ScrollView style={s.page} contentContainerStyle={s.scroll}><Label>Employee workspace</Label><Text style={{color:C.navy,fontSize:28,fontWeight:"900"}}>Profile</Text><Notice title="No workforce session">Profile data and account controls are not loaded. Connect the authorized OnSite service to continue.</Notice><Body>Workforce identity, SIA details, personal contact details and photo must remain protected and separate from Training Portal learner accounts.</Body></ScrollView>}
