import { Tabs } from "expo-router";
import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HapticTab } from "@/components/haptic-tab";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { C } from "@/src/features/onsite/shared";
export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const bottom = Platform.OS === "web" ? 10 : Math.max(insets.bottom, 8);
  return <Tabs screenOptions={{ headerShown: false, tabBarButton: HapticTab, tabBarActiveTintColor: C.peace, tabBarInactiveTintColor: C.mutedFg, tabBarStyle: { height: 58 + bottom, paddingTop: 6, paddingBottom: bottom, backgroundColor: "white", borderTopColor: C.border }, tabBarLabelStyle: { fontSize: 10, fontWeight: "700" } }}>
    <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: ({color}) => <IconSymbol name="house.fill" size={22} color={color} /> }} />
    <Tabs.Screen name="shifts" options={{ title: "Shifts", tabBarIcon: ({color}) => <IconSymbol name="calendar" size={22} color={color} /> }} />
    <Tabs.Screen name="clock" options={{ title: "Clock", tabBarIcon: ({color}) => <IconSymbol name="location.fill" size={22} color={color} />, tabBarLabelStyle: { fontSize: 10, fontWeight: "900" } }} />
    <Tabs.Screen name="requests" options={{ title: "Requests", tabBarIcon: ({color}) => <IconSymbol name="tray.fill" size={22} color={color} /> }} />
    <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: ({color}) => <IconSymbol name="person.crop.circle.fill" size={22} color={color} /> }} />
  </Tabs>;
}
