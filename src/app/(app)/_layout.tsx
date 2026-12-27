import {
  Redirect,
  Slot,
  useGlobalSearchParams,
  usePathname,
} from "expo-router";
import { useEffect, useState } from "react";
import { Platform, View } from "react-native";
import { AddProvider } from "@/components/Add";
import { ConfirmEmail } from "@/components/ConfirmEmail";
import { FirstCompany } from "@/components/FirstCompany";
import { Navigation } from "@/components/Navigation";
import { Track } from "@/components/Track";
import { Opening } from "@/components/Opening";
import { isStill, softHeight, softOpacity } from "@/components/motion";
import { Button, Notice } from "@/components/ui";
import { PlaceChatBeside } from "@/components/PlaceChat";
import { PlacesProvider } from "@/lib/place";
import { ChatsProvider } from "@/lib/chats";
import { useCompanies } from "@/lib/company";
import { useKeyboardArea } from "@/lib/in-sight";
import { useMe } from "@/lib/me";
import { ReadingsProvider } from "@/lib/readings";
import { returnTo } from "@/lib/return-to";
import { useSession } from "@/lib/session";
import { useIsWide } from "@/lib/theme";
import { useIsTyping, useRise } from "@/lib/typing";
import { useVisits } from "@/lib/way-back";
import { useTranslation } from "react-i18next";

export default function AppLayout() {
  const { t } = useTranslation();
  const { token } = useSession();
  const me = useMe();
  const { company, isReady } = useCompanies();
  const path = usePathname();
  if (token === undefined) return <Opening />;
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
    return <Opening />;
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
  // In a conversation it goes there in one movement, and the menu stays under the keyboard
  const isTalking = usePathname() === "/assistant";
  const rise = useRise(isTalking);
  const isTyping = useIsTyping();
  const isMenuAway = !wide && isTalking && (!!rise || isTyping);
  const [menu, setMenu] = useState(0);
  return (
    <ReadingsProvider>
      <ChatsProvider>
        <PlacesProvider>
          <AddProvider>
            <View
              style={[
                { flexDirection: wide ? "row" : "column-reverse" },
                isTalking && Platform.OS === "web"
                  ? [
                      {
                        position: "absolute",
                        left: 0,
                        right: 0,
                        top: rise?.top ?? 0,
                        height: rise ? rise.seen + (wide ? 0 : menu) : "100%",
                      },
                      !isStill() && softHeight,
                    ]
                  : area
                    ? { position: "absolute", left: 0, right: 0, ...area }
                    : { flex: 1 },
              ]}
            >
              {(wide || isTalking || !area) && (
                <View
                  aria-hidden={isMenuAway}
                  pointerEvents={isMenuAway ? "none" : "auto"}
                  onLayout={({ nativeEvent }) =>
                    setMenu(nativeEvent.layout.height)
                  }
                  style={[
                    {
                      // Over the page, as its button is taller than it
                      zIndex: 1,
                      flexDirection: wide ? "row" : "column",
                      opacity: isMenuAway ? 0 : 1,
                    },
                    softOpacity,
                  ]}
                >
                  <Navigation />
                </View>
              )}
              <Track>
                <Slot />
              </Track>
              {wide && <PlaceChatBeside />}
            </View>
          </AddProvider>
        </PlacesProvider>
      </ChatsProvider>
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
  return saved ? <Redirect href="/login" /> : <Opening />;
}
