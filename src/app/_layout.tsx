import { Barlow_400Regular } from "@expo-google-fonts/barlow/400Regular";
import { Barlow_500Medium } from "@expo-google-fonts/barlow/500Medium";
import { Barlow_600SemiBold } from "@expo-google-fonts/barlow/600SemiBold";
import { BarlowSemiCondensed_600SemiBold } from "@expo-google-fonts/barlow-semi-condensed/600SemiBold";
import { Caveat_600SemiBold } from "@expo-google-fonts/caveat/600SemiBold";
import { useFonts } from "expo-font";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Opening } from "@/components/Opening";
import { Toasts } from "@/components/Toasts";
import { VisitBar } from "@/components/VisitBar";
import { languagePreference } from "@/i18n/language";
import { ApiError } from "@/lib/api";
import { listenToErrors } from "@/lib/trail";
import { useFocusInSight } from "@/lib/in-sight";
import { SessionProvider } from "@/lib/session";
import { CompanyProvider } from "@/lib/company";
import { paintBrowser, themePreference, useMode, useTheme } from "@/lib/theme";

/** Trying again only helps when the problem can go away by itself. */
const shouldRetry = (attempts: number, error: Error) =>
  attempts < 2 &&
  !(
    // What is wrong with a request stays wrong
    error instanceof ApiError && error.status >= 400 && error.status < 500
  );

export default function RootLayout() {
  const [fontsLoaded, fontsError] = useFonts({
    Barlow_400Regular,
    Barlow_500Medium,
    Barlow_600SemiBold,
    BarlowSemiCondensed_600SemiBold,
    Caveat_600SemiBold,
  });
  const [queryClient] = useState(
    () =>
      new QueryClient({ defaultOptions: { queries: { retry: shouldRetry } } })
  );
  // Without them, everything would appear in English and then change
  const language = languagePreference.use();
  const theme = themePreference.use();
  const mode = useMode();
  useFocusInSight();
  useEffect(listenToErrors, []);
  useEffect(() => paintBrowser(mode), [mode]);
  if ((!fontsLoaded && !fontsError) || !language || !theme) {
    return <Opening />;
  }
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <CompanyProvider>
            <StatusBar style={mode === "dark" ? "light" : "dark"} />
            <View style={{ flex: 1 }}>
              <VisitBar />
              <View style={{ flex: 1 }}>
                <Pages isDark={mode === "dark"} />
              </View>
            </View>
            <Toasts />
          </CompanyProvider>
        </SessionProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

function Pages({ isDark }: { isDark: boolean }) {
  const { ground } = useTheme();
  return (
    // What is seen of a page while it loads
    <ThemeProvider
      value={{
        ...DefaultTheme,
        dark: isDark,
        colors: { ...DefaultTheme.colors, background: ground },
      }}
    >
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: ground },
        }}
      />
    </ThemeProvider>
  );
}
