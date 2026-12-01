import React, { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { trpc } from "@/lib/trpc";
import { setWorkforceToken } from "@/lib/workforce-auth";
import { Body, Button, C, Label, Notice, s } from "./shared";

export default function SignInScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const signIn = trpc.workforce.auth.signIn.useMutation({ retry: false });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(false);
  const submit = async () => {
    if (!email.trim() || email.trim().length > 320 || !password || password.length > 200) {
      Alert.alert("Check your details", "Enter an email address and password to continue."); return;
    }
    setSubmitting(true); setError(false);
    try {
      const result = await signIn.mutateAsync({ email: email.trim(), password });
      await setWorkforceToken(result.token);
      if (result.user.mustChangePassword) router.replace("/change-password");
      else if (result.user.role !== "employee") router.replace("/admin");
      else router.replace("/(tabs)");
    } catch {
      setError(true);
    } finally {
      setSubmitting(false);
    }
  };
  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 24, justifyContent: "center", gap: 20 }} keyboardShouldPersistTaps="handled">
      <View style={{ gap: 12 }}>
        <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: C.navy, alignItems: "center", justifyContent: "center" }}><Text style={{ color: "white", fontSize: 24, fontWeight: "900" }}>24</Text></View>
        <Label color={C.peace}>24Peace · OnSite</Label>
        <Text style={{ color: C.navy, fontSize: 32, lineHeight: 38, fontWeight: "900" }}>Your shifts,{"\n"}clearly in view.</Text>
        <Body>Sign in with your existing OnSite workforce account.</Body>
      </View>
      <View style={{ backgroundColor: "#fff", borderRadius: 18, borderWidth: 1, borderColor: C.border, padding: 20, gap: 14 }}>
        <Text style={{ color: C.fg, fontSize: 19, fontWeight: "800" }}>Sign in</Text>
        <View style={{ gap: 7 }}><Label>Email address</Label><TextInput accessibilityLabel="Email address" value={email} onChangeText={setEmail} maxLength={320} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="username" placeholder="you@example.com" placeholderTextColor={C.mutedFg} style={s.field} /></View>
        <View style={{ gap: 7 }}><Label>Password</Label><View style={{ flexDirection: "row", gap: 8 }}><TextInput accessibilityLabel="Password" value={password} onChangeText={setPassword} maxLength={200} secureTextEntry={!visible} textContentType="password" placeholder="Enter your password" placeholderTextColor={C.mutedFg} style={[s.field, { flex: 1 }]} /><Pressable accessibilityRole="button" accessibilityLabel={visible ? "Hide password" : "Show password"} onPress={() => setVisible(v => !v)} style={{ minWidth: 62, minHeight: 50, justifyContent: "center", alignItems: "center" }}><Text style={{ color: C.navy, fontWeight: "700" }}>{visible ? "Hide" : "Show"}</Text></Pressable></View></View>
        <Pressable accessibilityRole="link" onPress={() => Alert.alert("Password help", "Password reset requires the authorized OnSite workforce service.")}><Text style={{ color: C.navy, fontWeight: "700", textAlign: "right" }}>Forgot password?</Text></Pressable>
        {error ? <Text accessibilityRole="alert" style={{ color: C.bad, fontWeight: "700" }}>We couldn’t sign you in. Check your details and try again.</Text> : null}
        <Button title={submitting ? "Signing in…" : "Sign in"} onPress={submit} disabled={submitting} />
      </View>
      <Notice title="Existing workforce accounts only">Employees and administrators sign in with organization-issued OnSite accounts. Your role controls access, and temporary passwords must be changed before continuing. There is no self-registration.</Notice>
      <View style={{ flexDirection: "row", justifyContent: "center", flexWrap: "wrap", gap: 15 }}>
        {(["Terms", "Privacy & GDPR", "SIA", "Contact"] as const).map(item => <Pressable key={item} accessibilityRole="link" onPress={() => Alert.alert(item, "Information pages will be connected to the approved OnSite service.")}><Text style={{ color: C.navySoft, fontSize: 12, fontWeight: "700" }}>{item}</Text></Pressable>)}
      </View>
    </ScrollView>
  </KeyboardAvoidingView>;
}
