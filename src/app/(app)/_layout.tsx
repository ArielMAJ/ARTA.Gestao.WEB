import {
  Redirect,
  Slot,
  useGlobalSearchParams,
  usePathname,
} from "expo-router";
import {
  type ComponentRef,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AddProvider } from "@/components/Add";
import { ConfirmEmail } from "@/components/ConfirmEmail";
import { LimitSheet } from "@/components/LimitSheet";
import { FirstCompany } from "@/components/FirstCompany";
import { Navigation } from "@/components/Navigation";
import { SolvedNotice } from "@/components/Support";
import { Track } from "@/components/Track";
import { Opening } from "@/components/Opening";
import { PasskeyOffer } from "@/components/PasskeyOffer";
import { isStill, softBottom, softOpacity } from "@/components/motion";
import { Button, Notice } from "@/components/ui";
import { PlaceChatBeside } from "@/components/PlaceChat";
import { PlacesProvider } from "@/lib/place";
import { ChatsProvider } from "@/lib/chats";
import { useCompanies } from "@/lib/company";
import { BAR, BarContext, TALL, afterScroll, isBarSmall } from "@/lib/bar";
import { useKeyboardArea } from "@/lib/in-sight";
import { useFeature, useMe } from "@/lib/me";
import { isMain } from "@/lib/places";
import { resizesPage } from "@/lib/resizes-page";
import { returnTo } from "@/lib/return-to";
import { useSession } from "@/lib/session";
import { useIsWide } from "@/lib/theme";
import { tokenStorage } from "@/lib/token-storage";
import {
  slideWithPage,
  takePlace,
  useCovered,
  useIsTyping,
} from "@/lib/typing";
import { useVisits } from "@/lib/way-back";
import { useTranslation } from "react-i18next";

export default function AppLayout() {
  const { t } = useTranslation();
  const { token } = useSession();
  const me = useMe();
  const { company, isReady } = useCompanies();
  const path = usePathname();
  if (token === undefined) return <Opening />;
  if (token === null) {
    return tokenStorage.isVisit() ? <Redirect href="/visit" /> : <LogInFirst />;
  }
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
  if (!company) return <FirstCompany />;
  // One that was never paid only has its plans, until it opens or is discarded
  const isUnpaid = company.plan_state === "unpaid";
  if (isUnpaid && !WHILE_UNPAID.test(path)) {
    return <Redirect href={"/plans" as "/"} />;
  }
  // Each company begins again, so nothing of one stays on the screen of another
  return (
    <Pages key={`${company.id} ${company.currency}`} hasMenu={!isUnpaid} />
  );
}

const WHILE_UNPAID = /^\/(plans?|new-company)(\/|$)/;

function Pages({ hasMenu }: { hasMenu: boolean }) {
  const wide = useIsWide();
  useVisits();
  // The page ends where the keyboard begins, so that all of it can be reached
  const area = useKeyboardArea();
  // In a conversation, the phone moves the page with the keyboard. Meanwhile the message
  // only goes down over the menu, and after that the page takes the size that is left
  const path = usePathname();
  const isTalking = path === "/assistant";
  const covered = useCovered(isTalking);
  const isTyping = useIsTyping();
  const isMenuAway = !wide && isTalking && (!!covered || isTyping);
  // It comes back over what was just pressed, such as the button to send
  const [isMenuReady, setIsMenuReady] = useState(true);
  useEffect(() => {
    if (isMenuAway) return setIsMenuReady(false);
    const ready = setTimeout(() => setIsMenuReady(true), 300);
    return () => clearTimeout(ready);
  }, [isMenuAway]);
  const [menu, setMenu] = useState(0);
  const page = useRef<ComponentRef<typeof View>>(null);
  // The glass bar is over the pages, and not under them. In a conversation there is
  // the message to write in that place, so it is as any other
  const isOver = useFeature("glass-bar") && !wide && hasMenu && !isTalking;
  const gap = Math.max(useSafeAreaInsets().bottom, 20);
  const isWriting = !!area;
  const isInside = !isMain(path);
  const bar = useMemo(
    () =>
      isOver
        ? { gap, tallest: isInside ? BAR.row : TALL, isAway: isWriting }
        : null,
    [isOver, isWriting, gap, isInside]
  );
  useSmallBar(page, isOver, isInside, path);
  const wasCovered = useRef(false);
  const takesPlace = !!covered && !wasCovered.current;
  useLayoutEffect(() => {
    if (covered && !wasCovered.current) takePlace(page.current, covered);
    wasCovered.current = !!covered;
  }, [covered]);
  const wasTyping = useRef(isTyping);
  useLayoutEffect(() => {
    if (wasTyping.current !== isTyping) slideWithPage();
    wasTyping.current = isTyping;
  }, [isTyping]);
  return (
    <ChatsProvider>
      <PlacesProvider>
        <AddProvider>
          <View style={{ flex: 1, overflow: "hidden" }}>
            <View
              ref={page}
              {...{ dataSet: { page: "" } }}
              style={[
                { flexDirection: wide ? "row" : "column-reverse" },
                isTalking && Platform.OS === "web"
                  ? [
                      {
                        position: "absolute",
                        left: 0,
                        right: 0,
                        top: 0,
                        bottom: covered - (isMenuAway ? menu : 0),
                      },
                      !isStill() &&
                        !takesPlace &&
                        !resizesPage &&
                        softBottom(isTyping),
                    ]
                  : area
                    ? { position: "absolute", left: 0, right: 0, ...area }
                    : { flex: 1 },
              ]}
            >
              {hasMenu && (wide || isTalking || !area) && (
                <View
                  {...{ dataSet: { menu: "" } }}
                  aria-hidden={isMenuAway}
                  pointerEvents={
                    isMenuAway || !isMenuReady
                      ? "none"
                      : isOver
                        ? "box-none"
                        : "auto"
                  }
                  onLayout={({ nativeEvent }) =>
                    setMenu(nativeEvent.layout.height)
                  }
                  style={[
                    isOver && {
                      position: "absolute",
                      left: 0,
                      right: 0,
                      bottom: 0,
                    },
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
              <BarContext value={bar}>
                <Track>
                  <Slot />
                </Track>
              </BarContext>
              {wide && hasMenu && <PlaceChatBeside />}
              <LimitSheet />
              <PasskeyOffer />
              <SolvedNotice />
            </View>
          </View>
        </AddProvider>
      </PlacesProvider>
    </ChatsProvider>
  );
}

/**
 * The bar gets small while someone reads down a page. In a page inside of another one it
 * begins small, as the buttons of that page are in the same place.
 */
function useSmallBar(
  page: RefObject<ComponentRef<typeof View> | null>,
  isOver: boolean,
  isInside: boolean,
  path: string
) {
  useLayoutEffect(
    () => isBarSmall.set(isOver && isInside),
    [isOver, isInside, path]
  );
  useEffect(() => {
    const element = page.current as unknown as HTMLElement | null;
    if (!isOver || Platform.OS !== "web" || !element) return;
    let from: EventTarget | null = null;
    let was = { isSmall: false, top: 0, moved: 0 };
    const scrolled = ({ target }: Event) => {
      if (!(target instanceof HTMLElement)) return;
      if (target.closest("[aria-hidden=true]")) return;
      const { scrollTop, scrollHeight, clientHeight } = target;
      // What only goes sideways, or is a small part of the page
      if (clientHeight < element.clientHeight / 2) return;
      // The first news of a page can already be of a long way
      if (target !== from) was = { isSmall: false, top: 0, moved: 0 };
      from = target;
      was = afterScroll(
        { ...was, isSmall: isBarSmall.get() },
        scrollTop,
        scrollHeight - clientHeight
      );
      if (was.isSmall || !isInside) isBarSmall.set(was.isSmall);
    };
    element.addEventListener("scroll", scrolled, true);
    return () => element.removeEventListener("scroll", scrolled, true);
  }, [page, isOver, isInside, path]);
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
