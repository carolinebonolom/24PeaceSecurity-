import React, { useState } from "react";
import { Alert, ScrollView, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { trpc } from "@/lib/trpc";
import { Body, Button, C, Card, Label, Notice, s } from "@/src/features/onsite/shared";

export default function ChangePasswordScreen() {
  const router = useRouter();
  const utils = trpc.useUtils();
  const changePassword = trpc.workforce.auth.changePassword.useMutation({ retry: false });
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState(false);
  const submit = async () => {
    if (newPassword.length < 10 || newPassword.length > 200 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) { Alert.alert("Password requirements", "Choose 10–200 characters with at least one ASCII letter and one digit."); return; }
    if (newPassword === currentPassword) { Alert.alert("Choose a new password", "Your new password must differ from your current password."); return; }
    if (newPassword !== confirmation) { Alert.alert("Passwords do not match", "Enter the same new password in both fields."); return; }
    try {
      await changePassword.mutateAsync({ currentPassword, newPassword });
      const user = await utils.workforce.auth.me.fetch();
      if (user.role !== "employee") router.replace("/admin");
      else router.replace("/(tabs)");
    } catch {
      setError(true);
    }
  };
  return <ScrollView style={s.page} contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
    <View style={{ gap: 5 }}><Label>Account security</Label><Text style={{ color: C.navy, fontSize: 28, fontWeight: "900" }}>Change password</Text><Body>Choose a new password before accessing OnSite.</Body></View>
    <Notice title="Password change required">Use your current temporary password. New passwords must be 10–200 characters, contain an ASCII letter and a digit, and differ from your current password.</Notice>
    <Card>
      <TextInput accessibilityLabel="Current password" autoCapitalize="none" secureTextEntry value={currentPassword} onChangeText={setCurrentPassword} maxLength={200} textContentType="password" placeholder="Current password" placeholderTextColor={C.mutedFg} style={s.field} />
      <TextInput accessibilityLabel="New password" autoCapitalize="none" secureTextEntry value={newPassword} onChangeText={setNewPassword} maxLength={200} textContentType="newPassword" placeholder="New password (10–200 characters)" placeholderTextColor={C.mutedFg} style={s.field} />
      <TextInput accessibilityLabel="Confirm new password" autoCapitalize="none" secureTextEntry value={confirmation} onChangeText={setConfirmation} maxLength={200} textContentType="newPassword" placeholder="Confirm new password" placeholderTextColor={C.mutedFg} style={s.field} />
      {error ? <Text accessibilityRole="alert" style={{ color: C.bad, fontWeight: "700" }}>Password could not be changed. Check your current password and try again.</Text> : null}
      <Button title={changePassword.isPending ? "Saving…" : "Save new password"} onPress={submit} disabled={changePassword.isPending || !currentPassword || !newPassword || !confirmation} />
    </Card>
  </ScrollView>;
}
