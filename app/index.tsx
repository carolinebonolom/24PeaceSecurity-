import React, { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { useRouter } from "expo-router";
import SignInScreen from "@/src/features/onsite/auth";
import { trpc } from "@/lib/trpc";
import { clearWorkforceToken, getWorkforceToken } from "@/lib/workforce-auth";
import { C } from "@/src/features/onsite/shared";

export default function Index() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [hasToken, setHasToken] = useState(false);
  useEffect(() => {
    let mounted = true;
    void getWorkforceToken().then((token) => {
      if (mounted) {
        setHasToken(Boolean(token));
        setReady(true);
      }
    }).catch(() => {
      if (mounted) setReady(true);
    });
    return () => { mounted = false; };
  }, []);
  const session = trpc.workforce.auth.me.useQuery(undefined, { enabled: ready && hasToken, retry: false });
  useEffect(() => {
    const user = session.data;
    if (!user) return;
    if (user.mustChangePassword) router.replace("/change-password");
    else if (user.role !== "employee") router.replace("/admin");
    else router.replace("/(tabs)");
  }, [session.data, router]);
  useEffect(() => {
    if (!session.isError) return;
    void clearWorkforceToken();
    setHasToken(false);
  }, [session.isError]);

  if (!ready || (hasToken && session.isLoading)) {
    return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.bg, gap: 12 }}>
      <ActivityIndicator color={C.peace} />
      <Text style={{ color: C.mutedFg }}>Checking your OnSite session…</Text>
    </View>;
  }
  return <SignInScreen />;
}
