import { type Href, router, usePathname } from "expo-router";
import {
  type ComponentRef,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  Platform,
  Pressable,
  View,
  type ViewStyle,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  BAR,
  type Between,
  TALL,
  isBarSmall,
  markAt,
  placeUnder,
  slides,
} from "@/lib/bar";
import { useWords } from "@/lib/company";
import { useGlass } from "@/lib/glass";
import { MORE, hrefOf, sectionOf } from "@/lib/places";
import { useAdd } from "./Add";
import { AssistantMark, GlassIcon, type GlassIconName } from "./GlassIcons";
import { isStill, softPress } from "./motion";
import { IN_BAR, useHasAssistant, useSections } from "./Places";
import { NewsDot, useHasNews } from "./SupportNews";
import { Text } from "./ui";

const HOLD_MS = 350;
/** Before this, a finger is only pressing */
const DRAGS_PX = 6;
const MARK_MS = 480;
const MARK_EASE = "cubic-bezier(0.22, 0.7, 0.2, 1)";

/** From whole to small and back, a little past the end, as something that has weight */
const morph = (): ViewStyle =>
  (Platform.OS === "web" && !isStill()
    ? {
        transitionProperty: "left, top, width, height, margin-top, opacity",
        transitionDuration: "460ms, 460ms, 460ms, 460ms, 460ms, 200ms",
        transitionTimingFunction:
          "cubic-bezier(0.3, 1.25, 0.4, 1), cubic-bezier(0.3, 1.25, 0.4, 1), cubic-bezier(0.3, 1.25, 0.4, 1), cubic-bezier(0.3, 1.25, 0.4, 1), cubic-bezier(0.3, 1.25, 0.4, 1), ease",
      }
    : {}) as ViewStyle;

/** Out of the way of a keyboard and of a screen reader too */
const HIDDEN = Platform.select({ web: { visibility: "hidden" } as object });

/** Holding would choose the text, or open a menu of the browser */
const HELD = Platform.select({
  web: {
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTouchCallout: "none",
  } as object,
});

/**
 * The menu of a phone, over the page: the assistant in a row of its own, and the pages
 * under it. A finger along it takes the pages with it.
 */
export function GlassBar() {
  const { t } = useTranslation();
  const words = useWords();
  const { theme, glass, mark, drop } = useGlass();
  const gap = Math.max(useSafeAreaInsets().bottom, 20);
  const width = Math.min(
    useWindowDimensions().width - 2 * BAR.side,
    BAR.widest
  );
  const path = usePathname();
  const hasNews = useHasNews();
  const isTalking = path === "/assistant";
  const isSmall = isBarSmall.use() && !isTalking;
  const main = useSections().slice(0, IN_BAR);
  const tabs = [
    ...main.map((section) => ({
      href: hrefOf(section),
      icon: section as GlassIconName,
      name: t(`nav.${section}`, words),
    })),
    { href: MORE, icon: "menu" as const, name: t("nav.more") },
  ];
  const count = tabs.length;
  const each = (width - 2 * BAR.around) / count;
  const section = main.findIndex((one) => one === sectionOf(path));
  const open = isTalking ? count : section < 0 ? count - 1 : section;

  const [near, setNear] = useState(open);
  const [isHeld, setIsHeld] = useState(false);
  const lens = useRef<ComponentRef<typeof View>>(null);
  const row = useRef<ComponentRef<typeof View>>(null);
  /** It changes in each frame of a finger, so it doesn't go through React */
  const show = (now: Between) => {
    const { at, seen } = markAt(now, count);
    setNear(now.share < 0.5 ? now.from : now.to);
    const style = (lens.current as unknown as HTMLElement | null)?.style;
    if (!style) return;
    const moves = now.isSmooth && !isStill();
    // From the assistant it is already in its place, and only appears
    const slides = moves && now.from < count;
    style.transition = [
      `transform ${slides ? MARK_MS : 0}ms ${MARK_EASE}`,
      `opacity ${moves ? 200 : 0}ms ease`,
      "scale 200ms ease",
    ].join(", ");
    style.transform = `translateX(${at * each}px)`;
    style.opacity = String(seen);
  };
  const was = useRef(open);
  useLayoutEffect(() => {
    const from = was.current;
    was.current = open;
    show({ from, to: open, share: 1, isSmooth: from !== open });
  }, [open, each]); // eslint-disable-line react-hooks/exhaustive-deps

  const now = useRef({ show, width, count, isSmall, tabs });
  useLayoutEffect(() => {
    now.current = { show, width, count, isSmall, tabs };
  });
  useEffect(() => {
    slides.heard = (between) => now.current.show(between);
    return () => void (slides.heard = null);
  }, []);

  useEffect(() => {
    const element = row.current as unknown as HTMLElement | null;
    if (Platform.OS !== "web" || !element) return;
    let from: number | null = null;
    let at: number | null = null;
    /** What was dragged isn't also pressed */
    let isDone = 0;
    const placeOf = (event: PointerEvent) => {
      const { width, count } = now.current;
      const { left } = element.getBoundingClientRect();
      return placeUnder(event.clientX - left, width, count);
    };
    const start = (event: PointerEvent) => {
      if (now.current.isSmall || !event.isPrimary || event.button) return;
      from = event.clientX;
      at = null;
    };
    const move = (event: PointerEvent) => {
      if (from === null) return;
      if (at === null) {
        if (Math.abs(event.clientX - from) < DRAGS_PX) return;
        element.setPointerCapture(event.pointerId);
        setIsHeld(true);
      }
      at = placeOf(event);
      const left = Math.floor(at);
      now.current.show({
        from: left,
        to: Math.ceil(at),
        share: at - left,
        isSmooth: false,
      });
      slides.pages?.to(at);
    };
    const end = (event: PointerEvent) => {
      const isPress = from !== null && at === null;
      from = null;
      // An iPhone forgets the click when another touch comes soon after it
      if (
        isPress &&
        event.type === "pointerup" &&
        event.pointerType !== "mouse"
      )
        return router.navigate(
          now.current.tabs[Math.round(placeOf(event))].href as Href
        );
      if (at === null) return;
      const place = at;
      at = null;
      isDone = performance.now();
      setIsHeld(false);
      const to = Math.round(place);
      if (slides.pages) slides.pages.leave(place);
      else router.navigate(now.current.tabs[to].href as Href);
      now.current.show({ from: to, to, share: 1, isSmooth: true });
    };
    const press = (event: MouseEvent) => {
      if (performance.now() - isDone > 80) return;
      event.stopPropagation();
      event.preventDefault();
    };
    element.addEventListener("pointerdown", start);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", end);
    element.addEventListener("pointercancel", end);
    element.addEventListener("click", press, true);
    return () => {
      element.removeEventListener("pointerdown", start);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", end);
      element.removeEventListener("pointercancel", end);
      element.removeEventListener("click", press, true);
    };
  }, []);

  /** In a conversation there are only the pages: the message is written over them */
  const top = isTalking ? 0 : BAR.row + BAR.between;
  const height = isSmall ? BAR.row : BAR.tabs;
  const down = isSmall ? TALL - BAR.row : top;
  const alone = Math.min(near, count - 1);
  return (
    <View
      pointerEvents="box-none"
      style={{
        alignItems: "center",
        paddingTop: isTalking ? 4 : 0,
        paddingBottom: gap,
      }}
    >
      <View
        pointerEvents="box-none"
        {...{ dataSet: { glass: isSmall ? "small" : "whole" } }}
        style={{ width, height: isTalking ? BAR.tabs : TALL }}
      >
        <View
          ref={row}
          accessibilityRole="tablist"
          style={[
            {
              position: "absolute",
              left: 0,
              top: down,
              width: isSmall ? BAR.row : width,
              height,
              borderRadius: BAR.tabs / 2,
            },
            glass,
            morph(),
            Platform.select({ web: { touchAction: "none" } as object }),
          ]}
        >
          <View
            aria-hidden
            pointerEvents="none"
            style={{
              position: "absolute",
              left: BAR.around,
              top: BAR.around,
              opacity: isSmall ? 0 : 1,
            }}
          >
            <View
              ref={lens}
              style={{ width: each, height: BAR.tabs - 2 * BAR.around }}
            >
              <View
                style={[
                  {
                    flex: 1,
                    borderRadius: BAR.tabs / 2 - BAR.around,
                    backgroundColor: mark,
                    transform: isHeld
                      ? [{ scaleX: 1.1 }, { scaleY: 1.2 }]
                      : undefined,
                  },
                  isHeld && drop,
                  softPress,
                ]}
              />
            </View>
          </View>
          {tabs.map(({ href, icon, name }, place) => {
            const isAway = isSmall && place !== alone;
            const color = place === near ? theme.accent : theme.ink;
            return (
              <Pressable
                key={href}
                accessibilityRole="tab"
                accessibilityLabel={
                  isSmall ? `${name}. ${t("nav.whole")}` : name
                }
                aria-selected={place === open}
                aria-hidden={isAway}
                disabled={isAway}
                onPress={() =>
                  isSmall
                    ? isBarSmall.set(false)
                    : router.navigate(href as Href)
                }
                style={[
                  {
                    position: "absolute",
                    top: 0,
                    left: isSmall
                      ? (BAR.row - each) / 2
                      : BAR.around + place * each,
                    width: each,
                    height,
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: isAway ? 0 : 1,
                  },
                  isAway && HIDDEN,
                  morph(),
                  HELD,
                ]}
              >
                <View>
                  <GlassIcon name={icon} size={25} color={color} />
                  {href === MORE && hasNews && (
                    <View style={{ position: "absolute", top: -2, right: -5 }}>
                      <NewsDot />
                    </View>
                  )}
                </View>
                <Text
                  kind="strong"
                  numberOfLines={1}
                  style={[
                    {
                      fontSize: 12,
                      lineHeight: 14,
                      height: isSmall ? 0 : 14,
                      marginTop: isSmall ? 0 : 2,
                      opacity: isSmall ? 0 : 1,
                      // In color it would be too weak over some pages
                      color: theme.ink,
                    },
                    morph(),
                  ]}
                >
                  {name}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <AssistantRow
          isAway={isTalking}
          isSmall={isSmall}
          width={width}
          style={glass}
        />
      </View>
    </View>
  );
}

/** What someone comes here to do, said in words, with a photo or by talking. */
function AssistantRow({
  isAway,
  isSmall,
  width,
  style,
}: {
  isAway: boolean;
  isSmall: boolean;
  width: number;
  style: ViewStyle;
}) {
  const { t } = useTranslation();
  const { theme } = useGlass();
  const has = useHasAssistant();
  const { openMenu, openAssistant, talk, photograph } = useAdd();
  const left = isSmall ? BAR.row + BAR.between : 0;
  const ways = [
    { icon: "camera", label: t("nav.photo"), onPress: photograph },
    { icon: "mic", label: t("capture.record"), onPress: talk },
  ] as const;
  const text = !has
    ? t("nav.add")
    : isSmall
      ? t("nav.assistant")
      : t("nav.ask");
  return (
    <View
      aria-hidden={isAway}
      pointerEvents={isAway ? "none" : "auto"}
      style={[
        {
          position: "absolute",
          left,
          top: isSmall ? TALL - BAR.row : 0,
          width: width - left,
          height: BAR.row,
          borderRadius: BAR.row / 2,
          flexDirection: "row",
          alignItems: "center",
          paddingRight: 6,
          opacity: isAway ? 0 : 1,
        },
        isAway && HIDDEN,
        style,
        morph(),
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={text}
        accessibilityHint={has ? t("nav.assistantHint") : undefined}
        delayLongPress={HOLD_MS}
        onPress={has ? openAssistant : openMenu}
        onLongPress={has ? talk : undefined}
        {...{ onContextMenu: (event: Event) => event.preventDefault() }}
        style={({ pressed }) => [
          {
            flex: 1,
            height: BAR.row,
            paddingLeft: 7,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            opacity: pressed ? 0.7 : 1,
          },
          HELD,
        ]}
      >
        {has ? (
          <AssistantMark />
        ) : (
          <View style={{ width: 34, alignItems: "center" }}>
            <GlassIcon name="add" color={theme.ink} />
          </View>
        )}
        <Text kind="strong" numberOfLines={1} style={{ flex: 1, fontSize: 16 }}>
          {text}
        </Text>
      </Pressable>
      {has &&
        ways.map(({ icon, label, onPress }) => (
          <Pressable
            key={icon}
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={onPress}
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <GlassIcon name={icon} size={23} color={theme.ink} />
          </Pressable>
        ))}
    </View>
  );
}
