import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const WORKFORCE_TOKEN_KEY = "onsite_workforce_token_v1";
let webToken: string | null = null;

export async function getWorkforceToken(): Promise<string | null> {
  if (Platform.OS === "web") return webToken;
  try {
    return await SecureStore.getItemAsync(WORKFORCE_TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setWorkforceToken(token: string): Promise<void> {
  if (Platform.OS === "web") {
    webToken = token;
    return;
  }
  await SecureStore.setItemAsync(WORKFORCE_TOKEN_KEY, token);
}

export async function clearWorkforceToken(): Promise<void> {
  if (Platform.OS === "web") {
    webToken = null;
    return;
  }
  try {
    await SecureStore.deleteItemAsync(WORKFORCE_TOKEN_KEY);
  } catch {
    // Clearing credentials must not expose or log token contents.
  }
}
