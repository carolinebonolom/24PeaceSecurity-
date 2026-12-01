import React from "react";
import { ScrollView, Text, View, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { Body, Button, C, Card, Label, Notice, previewShifts, s } from "@/src/features/onsite/shared";
export default function HomeScreen() {
  const router = useRouter(); const next = previewShifts[0];
  return <ScrollView style={s.page} contentContainerStyle={s.scroll}>
    <View style={{ flexDirection:"row",justifyContent:"space-between",alignItems:"center" }}><View><Label color={C.peace}>24Peace · OnSite</Label><Text style={{color:C.navy,fontSize:28,fontWeight:"900",marginTop:4}}>Hello, team</Text></View><Pressable accessibilityLabel="Notifications" onPress={()=>router.push("/notifications")} style={{width:44,height:44,borderRadius:14,backgroundColor:"white",borderWidth:1,borderColor:C.border,alignItems:"center",justifyContent:"center"}}><Text style={{fontSize:18}}>♧</Text></Pressable></View>
    <Notice title="Sample preview">Fictional temporary information only. You are not signed in to an OnSite workforce account.</Notice>
    <Card style={{backgroundColor:C.navy,borderColor:C.navy}}><Label color="#b5dff5">DUTY STATUS</Label><Text style={{color:"white",fontSize:22,fontWeight:"900"}}>Live status unavailable</Text><Text style={{color:"#dfe6ff",lineHeight:21}}>Connect the authorized OnSite workforce service to check whether you are on duty or clockable.</Text><Button title="Open clock" onPress={()=>router.push("/(tabs)/clock")} style={{backgroundColor:C.peace,borderColor:C.peace}} /></Card>
    <View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center"}}><Text style={{color:C.fg,fontSize:18,fontWeight:"800"}}>Next shift · preview</Text><Pressable onPress={()=>router.push("/(tabs)/shifts")}><Text style={{color:C.navy,fontWeight:"800"}}>All shifts</Text></Pressable></View>
    <Card><Label>{next.date} · {next.start}–{next.end}</Label><Text style={{color:C.fg,fontSize:18,fontWeight:"800"}}>{next.site}</Text><Body>{next.address}</Body><Text style={{color:C.warn,fontWeight:"700"}}>Confirmation pending · sample</Text><Button title="View shifts" variant="outline" onPress={()=>router.push("/(tabs)/shifts")} /></Card>
    <View style={{flexDirection:"row",gap:10}}><Quick label="Shifts" value="Explore roster" onPress={()=>router.push("/(tabs)/shifts")} /><Quick label="Requests" value="Not connected" onPress={()=>router.push("/(tabs)/requests")} /></View>
    <Text style={{color:C.mutedFg,fontSize:12,lineHeight:18}}>Times are displayed in London business time (Europe/London). This preview has no offline action queue.</Text>
  </ScrollView>;
}
function Quick({label,value,onPress}:{label:string;value:string;onPress:()=>void}) { return <Pressable onPress={onPress} style={{flex:1,backgroundColor:"white",borderRadius:14,borderWidth:1,borderColor:C.border,padding:14,gap:8,minHeight:92}}><Label>{label}</Label><Text style={{color:C.navy,fontWeight:"800"}}>{value}</Text></Pressable>; }
