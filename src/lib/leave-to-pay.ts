import { Linking, Platform } from "react-native";

/** The page of who takes the payments, in this same tab, so that it comes back here. */
export function leaveToPay(url: string): void {
  if (!/^https:\/\//.test(url) && !/^http:\/\/localhost[:/]/.test(url)) return;
  if (Platform.OS === "web") window.location.assign(url);
  else void Linking.openURL(url);
}
