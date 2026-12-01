import React, { useState } from "react";
import { Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Location from "expo-location";
import { Body, Button, C, Card, Label, Notice, s } from "./shared";

type Point = { latitude: number; longitude: number; accuracy: number };
const stages = ["Location", "Uniform photo", "Confirm"];
export default function ClockScreen() {
  const [stage, setStage] = useState(0);
  const [point, setPoint] = useState<Point | null>(null);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [capturing, setCapturing] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [ack, setAck] = useState(false);
  const [reason, setReason] = useState("");
  const [gpsUnavailable, setGpsUnavailable] = useState(false);
  const [previewOnDuty, setPreviewOnDuty] = useState(false);
  const isClockIn = !previewOnDuty;
  const getLocation = async () => {
    try {
      const p = await Location.requestForegroundPermissionsAsync();
      if (p.status !== "granted") { Alert.alert("Location permission needed", "Allow location while using the app to continue. You can change this in device Settings."); return; }
      const result = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Location request timed out")), 15000)),
      ]);
      setPoint({ latitude: result.coords.latitude, longitude: result.coords.longitude, accuracy: result.coords.accuracy ?? 0 });
      setGpsUnavailable(false);
      setStage(1);
    } catch { Alert.alert("Location unavailable", "Check device location services and try again. No clock action has been submitted."); }
  };
  const startCamera = async () => {
    if (!cameraPermission?.granted) { const p = await requestCameraPermission(); if (!p.granted) { Alert.alert("Camera permission needed", "Attendance evidence must be captured live using the front camera. Gallery upload is not available for clocking."); return; } }
    setCapturing(true);
  };
  const captureRef = React.useRef<CameraView>(null);
  const snap = async () => {
    const result = await captureRef.current?.takePictureAsync({ quality: 0.7, skipProcessing: true });
    if (result?.uri) { setPhotoUri(result.uri); setCapturing(false); }
  };
  const submit = () => Alert.alert("OnSite connection unavailable", "Nothing was sent. The clock action cannot be confirmed without the authorized workforce server.");
  const validReason = reason.trim().length >= 5 && reason.length <= 500;
  return <ScrollView style={s.page} contentContainerStyle={s.scroll}>
    <View style={{ gap: 5 }}><Label>Attendance · not live</Label><Text style={{ color: C.navy, fontSize: 28, fontWeight: "900" }}>{isClockIn ? "Clock in" : "Clock out"}</Text><Body>Location → {isClockIn ? "live uniform evidence" : "optional photo / location reason"} → review.</Body></View>
    <Notice title="Clock actions are not live">Workforce sign-in and shift APIs are connected. Attendance procedures exist, but they do not accept the uniform-photo evidence captured here. This screen does not upload that photo, so clock-in/out stays fail-closed; no event is submitted.</Notice>
    <Card style={{ padding: 12, gap: 8 }}><Text style={{ color: C.fg, fontWeight: "700" }}>Fictional sample status</Text><View style={{ flexDirection: "row", gap: 8 }}><Button title="Off duty · clock-in preview" variant={isClockIn ? "primary" : "outline"} onPress={() => { setPreviewOnDuty(false); setStage(0); }} style={{ flex: 1 }} /><Button title="On duty · clock-out preview" variant={!isClockIn ? "primary" : "outline"} onPress={() => { setPreviewOnDuty(true); setStage(0); }} style={{ flex: 1 }} /></View></Card>
    <View style={{ flexDirection: "row", gap: 6 }}>{stages.map((name, i) => <View key={name} style={{ flex: 1, gap: 7 }}><View style={{ height: 5, borderRadius: 9, backgroundColor: i <= stage ? C.peace : C.border }} /><Text style={{ color: i === stage ? C.navy : C.mutedFg, fontSize: 10, fontWeight: "800" }}>{i+1}. {name}</Text></View>)}</View>
    {stage === 0 ? <Card><Text style={{ color: C.fg, fontSize: 18, fontWeight: "800" }}>Your location</Text><Body>Location is requested only when you tap below. No background tracking is used.</Body><Button title={point ? "Refresh location" : "Use current location"} onPress={getLocation} />{!isClockIn && !point ? <Button title="Simulate unavailable GPS (preview only)" variant="outline" onPress={() => { setGpsUnavailable(true); setStage(1); }} /> : null}{gpsUnavailable ? <Notice title="Fictional GPS exception">No location was obtained in this sample. The live service must accept a reason before clock-out; this preview will not submit one.</Notice> : null}{point ? <View style={{ gap: 5 }}><Text style={{ color: C.fg, fontWeight: "700" }}>Lat {point.latitude.toFixed(5)} · Lon {point.longitude.toFixed(5)}</Text><Text style={{ color: point.accuracy > 100 ? C.warn : C.ok, fontWeight: "700" }}>Accuracy ±{Math.round(point.accuracy)} m {point.accuracy > 100 ? "· low accuracy — retry recommended" : ""}</Text><Notice title="Site validation unavailable">A live site and radius have not been supplied. GPS alone cannot authorize a clock-in.</Notice></View> : null}</Card> : null}
    {stage === 1 ? <Card><Text style={{ color: C.fg, fontSize: 18, fontWeight: "800" }}>{isClockIn ? "Live uniform photo" : "Clock-out evidence"}</Text><Body>{isClockIn ? "Use the front camera. Gallery photos cannot be used as attendance evidence." : "A clock-out photo is optional unless company settings require it. Live settings are not available in this preview."}</Body>
      {!isClockIn && !photoUri && !capturing ? <Button title="Skip photo in sample preview" variant="outline" onPress={() => { setPhotoUri("preview-skipped"); }} /> : null}{capturing ? <View style={{ height: 340, borderRadius: 14, overflow: "hidden", backgroundColor: "#111" }}><CameraView ref={captureRef} style={{ flex: 1 }} facing="front" mode="picture"><View pointerEvents="none" style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><View style={{ width: "76%", height: "70%", borderWidth: 2, borderColor: "white", borderRadius: 28, alignItems: "center", justifyContent: "flex-end", paddingBottom: 14 }}><Text style={{ color: "white", backgroundColor: "#0008", padding: 6, borderRadius: 6 }}>Frame face, shoulders and badge</Text></View></View></CameraView><Button title="Capture live photo" onPress={snap} style={{ marginTop: 10 }} /></View> : photoUri ? <View style={{ gap: 10 }}><Text style={{ color: C.ok, fontWeight: "800" }}>Live photo captured for this preview session</Text><Button title="Retake photo" variant="outline" onPress={() => { setPhotoUri(null); startCamera(); }} /></View> : <Button title="Open front camera" onPress={startCamera} />}
      <View style={{ gap: 8, paddingTop: 4 }}>{isClockIn ? ["Full uniform", "SIA badge visible", "Black trousers and safety footwear", "Hi-vis worn where required", "Professional appearance"].map(label => <Pressable key={label} accessibilityRole="checkbox" accessibilityState={{ checked: ack }} onPress={() => setAck(v => !v)} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 40 }}><View style={{ width: 22, height: 22, borderWidth: 1, borderColor: ack ? C.peace : C.input, backgroundColor: ack ? C.peace : "white", borderRadius: 6, alignItems: "center", justifyContent: "center" }}><Text style={{ color: "white", fontWeight: "900" }}>{ack ? "✓" : ""}</Text></View><Text style={{ color: C.fg, flex: 1 }}>{label}</Text></Pressable>) : <View><Text style={{color:C.mutedFg}}>No uniform acknowledgement is required for the clock-out preview.</Text></View>}<Text style={{ color: C.mutedFg, fontSize: 12 }}>Tap to acknowledge every listed item.</Text></View>
    </Card> : null}
    {stage === 2 ? <Card><Text style={{ color: C.fg, fontSize: 18, fontWeight: "800" }}>Review {isClockIn ? "clock-in" : "clock-out"}</Text><Body>Evidence collected on this device is not sent to any server in preview mode.</Body><View style={{ gap: 8 }}><Summary label="Location" value={point ? `Captured · ±${Math.round(point.accuracy)} m` : gpsUnavailable ? "Unavailable · preview" : "Missing"} /><Summary label="Clock-out photo" value={photoUri === "preview-skipped" ? "Skipped in fictional preview" : photoUri ? "Captured" : "Missing"} />{isClockIn ? <Summary label="Uniform acknowledgement" value={ack ? "Checked" : "Not checked"} /> : null}<Summary label="Site / geofence" value="Unavailable" /></View><Notice title="Clock action unavailable">The workforce attendance API does not accept uniform-photo evidence, and this screen does not upload it. Location and photo remain on this device; no clock event is submitted or queued.</Notice>{gpsUnavailable && !isClockIn ? <><Text style={{ color: C.fg, fontWeight: "700" }}>Reason for unavailable GPS</Text><Body>When the live server allows clock-out without GPS, enter a reason (5–500 characters in the UI). Nothing is sent in this preview.</Body><TextInput maxLength={500} value={reason} onChangeText={setReason} multiline placeholder="Explain why location is unavailable" placeholderTextColor={C.mutedFg} style={[s.field,{height:82,textAlignVertical:"top",paddingTop:12}]} /></> : <Notice title="Geofence reason is server-directed">Only request a reason if the live server determines the device is outside the assigned radius. The preview cannot assess a geofence.</Notice>}<Button title={isClockIn ? "Clock in" : "Clock out"} onPress={submit} disabled={(!point && !(gpsUnavailable && !isClockIn && validReason)) || !photoUri || (isClockIn && !ack)} /><Text style={{ color: C.bad, fontWeight: "700", textAlign: "center" }}>Unavailable · no event sent</Text></Card> : null}
    <View style={{ flexDirection: "row", gap: 8 }}>{stage > 0 ? <Button title="Back" variant="outline" onPress={() => setStage(v => Math.max(0, v - 1))} style={{ flex: 1 }} /> : null}{stage < 2 ? <Button title={stage === 0 ? "Next" : "Review"} onPress={() => { if (stage === 0 && !point && !(gpsUnavailable && !isClockIn && validReason)) { Alert.alert("Location required", "Capture location before continuing, or use the fictional unavailable-GPS clock-out path."); return; } if (stage === 1 && (!photoUri || (isClockIn && !ack))) { Alert.alert("Evidence required", "Capture a live photo and acknowledge the uniform checklist."); return; } setStage(v => Math.min(2, v + 1)); }} disabled={(stage === 0 && !point && !(gpsUnavailable && !isClockIn && validReason)) || (stage === 1 && (!photoUri || (isClockIn && !ack)))} style={{ flex: 1 }} /> : null}</View>
    <Pressable accessibilityRole="button" onPress={() => Alert.alert("Attendance exception", "This does not clock in or out. An attendance-exception request procedure is not available in this app yet.")} style={{ paddingVertical: 8 }}><Text style={{ color: C.navy, fontWeight: "700", textAlign: "center" }}>Can't clock? Request an attendance exception</Text></Pressable>
    <Notice title="Clock-out remains fail-closed">No attendance status or clock-out settings are loaded here. Clock-out photos are optional unless company settings require them; if GPS is unavailable, the API requires a nonempty reason (UI minimum 5, maximum 500). This screen cannot upload its captured photo or safely submit the event.</Notice>
  </ScrollView>;
}
function Summary({ label, value }: { label: string; value: string }) { return <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, borderBottomWidth: 1, borderColor: C.border }}><Text style={{ color: C.mutedFg }}>{label}</Text><Text style={{ color: C.fg, fontWeight: "700" }}>{value}</Text></View>; }
