import {
  Redirect,
  Slot,
  useGlobalSearchParams,
  usePathname,
} from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { AddProvider } from "@/components/Add";
import { ConfirmEmail } from "@/components/ConfirmEmail";
import { FirstCompany } from "@/components/FirstCompany";
import { SkeletonList } from "@/components/Marks";
import { Navigation } from "@/components/Navigation";
import { Button, Notice } from "@/components/ui";
import { useCompanies } from "@/lib/company";
import { useKeyboardArea } from "@/lib/in-sight";
import { useMe } from "@/lib/me";
import { ReadingsProvider } from "@/lib/readings";
import { returnTo } from "@/lib/return-to";
import { useSession } from "@/lib/session";
import { useIsWide, useTheme } from "@/lib/theme";
import { useVisits } from "@/lib/way-back";
import { useTranslation } from "react-i18next";

export default function AppLayout() {
  const { t } = useTranslation();
  const { token } = useSession();
  const me = useMe();
  const theme = useTheme();
  const { company, isReady } = useCompanies();
  const path = usePathname();
  if (token === undefined) return null;
  if (token === null) return <LogInFirst />;
  if (me.error && !me.data) {
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: 24, gap: 12 }}>
        <Notice>{me.error.message}</Notice>
        <Button label={t("common.tryAgain")} onPress={() => me.refetch()} />
      </View>
    );
  }
  if (!isReady || !me.data) {
    return (
      <View style={{ flex: 1, padding: 24, backgroundColor: theme.ground }}>
        <SkeletonList />
      </View>
    );
  }
  if (me.data.must_confirm_email) return <ConfirmEmail user={me.data} />;
  if (!company) {
    return me.data.is_admin && path === "/platform" ? (
      <Slot />
    ) : (
      <FirstCompany />
    );
  }
  // Each company begins again, so nothing of one stays on the screen of another
  return <Pages key={`${company.id} ${company.currency}`} />;
}

function Pages() {
  const wide = useIsWide();
  useVisits();
  // The page ends where the keyboard begins, so that all of it can be reached
  const area = useKeyboardArea();
  return (
    <ReadingsProvider>
      <AddProvider>
        <View
          style={[
            { flexDirection: wide ? "row" : "column-reverse" },
            area
              ? { position: "absolute", left: 0, right: 0, ...area }
              : { flex: 1 },
          ]}
        >
          {(wide || !area) && <Navigation />}
          <View style={{ flex: 1 }}>
            <Slot />
          </View>
        </View>
      </AddProvider>
    </ReadingsProvider>
  );
}

/** And come back to the same page */
function LogInFirst() {
  const { ended, left } = useSession();
  const path = usePathname();
  const params = useGlobalSearchParams<Record<string, string>>();
  const [address] = useState(() => {
    const inPath = new Set(path.split("/"));
    const rest = Object.entries(params).filter(
      ([, value]) => typeof value === "string" && !inPath.has(value)
    );
    const search = new URLSearchParams(rest).toString();
    return search ? `${path}?${search}` : path;
  });
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    // Who logged out has finished. Who was sent out comes back
    if (left && !ended) returnTo.clear();
    else returnTo.save(address, left);
    setSaved(true);
  }, [address, ended, left]);
  return saved ? <Redirect href="/login" /> : null;
}
