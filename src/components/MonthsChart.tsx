import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Animated,
  Pressable,
  View,
  type ViewStyle,
  useWindowDimensions,
} from "react-native";
import {
  MONTHS,
  STEPS,
  canGoBack,
  latestEnd,
  moveWindow,
  stepFor,
  windowWith,
} from "@/lib/chart";
import { useOverview } from "@/lib/data";
import { monthName, periodTitle, shortMonth, thisMonth } from "@/lib/dates";
import { money, shortMoney, smallestMoney } from "@/lib/money";
import {
  RADIUS,
  WIDE,
  useControlHeight,
  useIsWide,
  useTheme,
} from "@/lib/theme";
import type { Overview } from "@/lib/types";
import { Line, Skeleton, aligned } from "./Marks";
import { Failed } from "./Toasts";
import { Going, MOVE_MS, Swap, go, softColor, useSmooth } from "./motion";
import { Button, Panel, Row, Text } from "./ui";

type Month = Overview["history"][number];

/** The names of the months, under the bars */
const NAMES = 32;
/** Half of a number of the scale, which is centered in its line */
const HALF = 8;
const GAP = 14;
/** "R$ 2,5 mil" and "2,5 mil", always the same so that the bars stay in their place */
const SCALE = { wide: 60, phone: 42 };
/** On a computer it uses the height of what is beside it, from the smallest to the largest */
const PLOT = { phone: 190, least: 240, most: 520 };
/** Around and inside of the panel: its padding and its border */
const AROUND = 34;

/**
 * The six months that the chart shows, which aren't always the ones of the page. While
 * others load, and when they can't, it stays with the ones that it has.
 */
export function useMonthsWindow(month: string) {
  const now = thisMonth();
  const [end, setEnd] = useState(month);
  const [shown, setShown] = useState<Month[]>();
  const [failed, setFailed] = useState<Error | null>(null);
  const query = useOverview(end);
  const arrived = query.isPlaceholderData ? undefined : query.data?.history;
  if (arrived && arrived !== shown) setShown(arrived);
  // When it is also the month of the page, the page says it and offers to try again
  if (query.error && !query.data && shown && end !== month) {
    setFailed(query.error);
    setEnd(shown[shown.length - 1].month);
  }
  const latest = latestEnd(month, now);
  const go = (next: string) => {
    setFailed(null);
    setEnd(next);
  };
  return {
    shown,
    failed,
    isLoading: !arrived,
    // Of what was asked for, and not of what is seen, so that quick presses add up
    older: canGoBack(end) ? () => go(moveWindow(end, -1, latest)) : undefined,
    newer: end < latest ? () => go(moveWindow(end, 1, latest)) : undefined,
    /** When another month is chosen */
    follow: (next: string) => go(windowWith(next, end, latestEnd(next, now))),
  };
}

/** What came in and went out in six months, side by side. */
export function MonthsChart({
  data,
  month,
  months,
  onChoose,
}: {
  data: Overview;
  /** The one of the page. `data` can still be of the last one */
  month: string;
  months: ReturnType<typeof useMonthsWindow>;
  onChoose: (month: string) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const wide = useIsWide();
  // With the mouse or the keyboard, whichever was the last one
  const [pointed, setPointed] = useState<string | null>(null);
  const leave = (name: string) =>
    setPointed((now) => (now === name ? null : now));
  const history = months.shown ?? data.history;
  const find = (name: string | null) =>
    history.find((one) => one.month === name);
  // Until its window arrives, the last one that was chosen
  const selected = find(month) ?? find(data.month);
  const detailed = find(pointed) ?? selected ?? history[history.length - 1];
  const most = Math.max(
    ...history.flatMap(({ income, expenses }) => [
      Number(income),
      Number(expenses),
    ])
  );
  const step = stepFor(most, smallestMoney());
  const top = step * STEPS || 1;
  const title = periodTitle(
    history[0].month,
    history[history.length - 1].month
  );
  return (
    <Frame
      heading={
        <>
          <Failed error={months.failed} />
          <View accessibilityLiveRegion="polite" style={{ flexShrink: 1 }}>
            <Swap text={title}>
              {(shown) => (
                <Text
                  kind="heading"
                  accessibilityRole="header"
                  numberOfLines={2}
                  // Two years take two lines on a small phone, as tall as the buttons
                  style={{ lineHeight: 22 }}
                >
                  {shown}
                </Text>
              )}
            </Swap>
          </View>
          <Row gap={6}>
            <Button
              iconOnly
              icon="chevron-left"
              label={t("month.older")}
              disabled={!months.older}
              onPress={months.older}
            />
            <Button
              iconOnly
              icon="chevron-right"
              label={t("month.newer")}
              disabled={!months.newer}
              onPress={months.newer}
            />
          </Row>
          {months.isLoading && <Slow />}
        </>
      }
      details={<Details of={detailed} />}
    >
      <Scale step={step} />
      <View
        role="group"
        aria-label={title}
        aria-busy={months.isLoading}
        style={{ flex: 1, marginTop: HALF }}
      >
        <Highlight index={selected ? history.indexOf(selected) : -1} />
        <Lines isQuiet={!step} />
        <View style={{ flex: 1, flexDirection: "row" }}>
          {history.map((one, index) => (
            <Pressable
              // By its place, so that the bars of a month become the ones of another
              key={index}
              accessibilityRole="button"
              accessibilityLabel={`${monthName(one.month)}: ${t("home.in")} ${money(one.income)}, ${t("home.out")} ${money(one.expenses)}, ${t("home.left")} ${money(balanceOf(one))}`}
              aria-pressed={one === selected}
              onPress={() => onChoose(one.month)}
              onHoverIn={() => setPointed(one.month)}
              onHoverOut={() => leave(one.month)}
              onFocus={() => setPointed(one.month)}
              onBlur={() => leave(one.month)}
              style={({ pressed }) => ({
                flex: 1,
                borderRadius: RADIUS.control,
                // See-through, as the lines are behind it
                backgroundColor: `${theme.ink}${pressed ? "1A" : one === detailed && one !== selected ? "0D" : "00"}`,
              })}
            >
              <View
                style={{
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "flex-end",
                  justifyContent: "center",
                  gap: 2,
                }}
              >
                <Bar share={Number(one.income) / top} color={theme.accent} />
                <Bar share={Number(one.expenses) / top} color={theme.waiting} />
              </View>
              <View
                style={{
                  height: NAMES,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Swap text={shortMonth(one.month)}>
                  {(name) => (
                    <Text
                      kind={one === selected ? "strong" : "body"}
                      tone={one === selected ? "ink" : "muted"}
                      numberOfLines={1}
                      style={[{ fontSize: wide ? 14 : 13 }, softColor]}
                    >
                      {name}
                    </Text>
                  )}
                </Swap>
              </View>
            </Pressable>
          ))}
        </View>
      </View>
    </Frame>
  );
}

const balanceOf = ({ income, expenses }: Month) =>
  Number(income) - Number(expenses);

/** The panel and the places of its parts, which are the same while it loads. */
function Frame({
  heading,
  details,
  children,
}: {
  heading: ReactNode;
  details: ReactNode;
  children: ReactNode;
}) {
  const wide = useIsWide();
  const control = useControlHeight();
  const height = useDetailsHeight();
  const above = AROUND + control + height + 2 * GAP;
  const inside = (
    <>
      <View
        style={{
          height: control,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        {heading}
      </View>
      <View style={{ minHeight: height }}>{details}</View>
      <View
        style={{
          flexDirection: "row",
          gap: 8,
          ...(wide
            ? { flex: 1, maxHeight: PLOT.most }
            : { height: PLOT.phone }),
        }}
      >
        {children}
      </View>
    </>
  );
  return wide ? (
    <Beside least={above + PLOT.least}>{inside}</Beside>
  ) : (
    <Panel style={{ gap: GAP }}>{inside}</Panel>
  );
}

/**
 * As tall as the column beside it. That one changes at once with the month, and this one
 * goes after it, so that the bars that were just pressed don't jump.
 */
function Beside({ least, children }: { least: number; children: ReactNode }) {
  const [height] = useState(() => new Animated.Value(0));
  const [isPlaced, setIsPlaced] = useState(false);
  const last = useRef(0);
  return (
    <View
      style={{ flex: 1.3, minHeight: least }}
      onLayout={({ nativeEvent }) => {
        const next = nativeEvent.layout.height;
        if (next === last.current) return;
        if (last.current) go(height, next, MOVE_MS).start();
        else height.setValue(next);
        last.current = next;
        setIsPlaced(true);
      }}
    >
      <Animated.View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          height: isPlaced ? height : "100%",
        }}
      >
        <Panel style={{ flex: 1, gap: GAP }}>{children}</Panel>
      </Animated.View>
    </View>
  );
}

/** Whether the three values fit side by side. With the menu, a small computer has less */
function useIsRoomy(): boolean {
  const { width } = useWindowDimensions();
  return width >= WIDE ? width >= 1200 : width >= 600;
}
const useDetailsHeight = () => (useIsRoomy() ? 21 + 6 + 41 : 21 + 6 + 3 * 22);

/** The values of one month. It also says which color is which. */
function Details({ of }: { of: Month }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const roomy = useIsRoomy();
  const left = balanceOf(of);
  const value = (label: string, amount: string | number, color?: string) => (
    <View
      style={
        roomy
          ? { flex: 1, gap: 2 }
          : { flexDirection: "row", justifyContent: "space-between", gap: 8 }
      }
    >
      <Row gap={6}>
        {color && (
          <View
            style={{
              width: 10,
              height: 10,
              borderRadius: 3,
              backgroundColor: color,
            }}
          />
        )}
        <Text kind="small" tone="muted">
          {label}
        </Text>
      </Row>
      <Text
        kind="figure"
        tone={!color && left < 0 ? "danger" : "ink"}
        style={aligned}
      >
        {money(amount)}
      </Text>
    </View>
  );
  return (
    // Every month has a label with all of this
    <View aria-hidden testID="month-details" style={{ gap: 6 }}>
      <Text kind="strong">{monthName(of.month)}</Text>
      <View style={roomy && { flexDirection: "row", gap: 12 }}>
        {value(t("home.in"), of.income, theme.accent)}
        {value(t("home.out"), of.expenses, theme.waiting)}
        {value(t("home.left"), left)}
      </View>
    </View>
  );
}

const INDEXES = Array.from({ length: STEPS + 1 }, (_, index) => index);

/** From zero, at the bottom, one number for each line. */
function Scale({ step }: { step: number }) {
  const wide = useIsWide();
  return (
    <View
      aria-hidden
      style={{
        width: wide ? SCALE.wide : SCALE.phone,
        marginTop: HALF,
        marginBottom: NAMES,
      }}
    >
      {INDEXES.map((index) => (
        <View
          key={index}
          style={{
            position: "absolute",
            right: 0,
            bottom: `${(index / STEPS) * 100}%`,
            height: HALF * 2,
            marginBottom: -HALF,
            justifyContent: "center",
          }}
        >
          <Swap
            text={
              step || !index
                ? shortMoney(Number((index * step).toFixed(2)), wide)
                : ""
            }
          >
            {(text) => (
              <Text
                kind="small"
                tone="muted"
                numberOfLines={1}
                style={[{ fontSize: 12, lineHeight: HALF * 2 }, aligned]}
              >
                {text}
              </Text>
            )}
          </Swap>
        </View>
      ))}
    </View>
  );
}

const FILL: ViewStyle = {
  position: "absolute",
  left: 0,
  right: 0,
  top: 0,
  bottom: 0,
};

/** Thin lines to compare the bars, and a stronger one where they begin. */
function Lines({ isQuiet }: { isQuiet: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const seen = useSmooth(isQuiet ? 0 : 1);
  return (
    <View pointerEvents="none" style={[FILL, { bottom: NAMES }]}>
      {INDEXES.map((index) => (
        <Animated.View
          key={index}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: `${(index / STEPS) * 100}%`,
            height: 1,
            backgroundColor: index ? theme.edge : theme.line,
            opacity: index ? seen : 1,
          }}
        />
      ))}
      <Animated.View
        aria-hidden={!isQuiet}
        style={[
          FILL,
          {
            alignItems: "center",
            justifyContent: "center",
            opacity: seen.interpolate({
              inputRange: [0, 1],
              outputRange: [1, 0],
            }),
          },
        ]}
      >
        {isQuiet && (
          <Text
            tone="muted"
            // Over the column of the month, which can be behind it
            style={{
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: RADIUS.control,
              backgroundColor: theme.surface,
            }}
          >
            {t("home.quiet")}
          </Text>
        )}
      </Animated.View>
    </View>
  );
}

/** Behind the month of the page. It slides to the next one that is chosen. */
function Highlight({ index }: { index: number }) {
  const theme = useTheme();
  // Where it was, while it goes away
  const [last, setLast] = useState(Math.max(index, 0));
  if (index >= 0 && index !== last) setLast(index);
  const at = useSmooth(last);
  const seen = useSmooth(index < 0 ? 0 : 1);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: 0,
        bottom: 0,
        width: `${100 / MONTHS}%`,
        left: at.interpolate({
          inputRange: [0, MONTHS],
          outputRange: ["0%", "100%"],
        }),
        borderRadius: RADIUS.control,
        backgroundColor: theme.accentSoft,
        opacity: seen,
      }}
    />
  );
}

function Bar({ share, color }: { share: number; color: string }) {
  const height = useSmooth(share);
  return (
    <Animated.View
      style={{
        width: "30%",
        maxWidth: 28,
        height: height.interpolate({
          inputRange: [0, 1],
          outputRange: ["0%", "100%"],
        }),
        // Little is still something
        minHeight: share > 0 ? 3 : 0,
        borderTopLeftRadius: 4,
        borderTopRightRadius: 4,
        backgroundColor: color,
      }}
    />
  );
}

/** Only when the answer takes long enough to wonder whether the press worked. */
function Slow() {
  const theme = useTheme();
  const [isSlow, setIsSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), 400);
    return () => clearTimeout(timer);
  }, []);
  const seen = useSmooth(isSlow ? 1 : 0);
  return (
    <Animated.View
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: -9,
        opacity: seen,
      }}
    >
      {isSlow && <Going color={theme.accent} track={theme.sunken} />}
    </Animated.View>
  );
}

/** Not all of them alike, as months never are */
const BARS = [
  [0.45, 0.3],
  [0.6, 0.38],
  [0.4, 0.46],
  [0.72, 0.42],
  [0.58, 0.34],
  [0.85, 0.5],
] as const;

/** The chart that is coming. */
export function MonthsSkeleton() {
  const theme = useTheme();
  const wide = useIsWide();
  const roomy = useIsRoomy();
  const control = useControlHeight();
  return (
    <Frame
      heading={
        <>
          <Line height={24} bar={16} width={150} />
          <Row gap={6}>
            <Skeleton height={control} width={control} />
            <Skeleton height={control} width={control} />
          </Row>
        </>
      }
      details={
        <View style={{ gap: 6 }}>
          <Line height={21} bar={13} width={120} />
          <View style={roomy && { flexDirection: "row", gap: 12 }}>
            {[62, 66, 42].map((width) => (
              <View
                key={width}
                style={
                  roomy
                    ? { flex: 1, gap: 2 }
                    : { flexDirection: "row", justifyContent: "space-between" }
                }
              >
                <Line height={roomy ? 17 : 22} bar={11} width={width} />
                <Line height={22} bar={14} width={92} />
              </View>
            ))}
          </View>
        </View>
      }
    >
      <View
        style={{
          width: wide ? SCALE.wide : SCALE.phone,
          justifyContent: "space-between",
          alignItems: "flex-end",
          marginBottom: NAMES - HALF,
        }}
      >
        {INDEXES.map((index) => (
          <Line key={index} height={HALF * 2} bar={9} width={28} />
        ))}
      </View>
      <View style={{ flex: 1, marginTop: HALF }}>
        <View
          style={{
            flex: 1,
            flexDirection: "row",
            borderBottomWidth: 1,
            borderColor: theme.line,
          }}
        >
          {BARS.map((pair, index) => (
            <View
              key={index}
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "flex-end",
                justifyContent: "center",
                gap: 2,
              }}
            >
              {pair.map((share) => (
                <View
                  key={share}
                  style={{
                    width: "30%",
                    maxWidth: 28,
                    height: `${share * 100}%`,
                    borderTopLeftRadius: 4,
                    borderTopRightRadius: 4,
                    overflow: "hidden",
                  }}
                >
                  <Skeleton height={PLOT.most} />
                </View>
              ))}
            </View>
          ))}
        </View>
        <View style={{ height: NAMES, flexDirection: "row" }}>
          {BARS.map((_, index) => (
            <View
              key={index}
              style={{ flex: 1, alignItems: "center", paddingTop: 5 }}
            >
              <Line height={22} bar={10} width={24} />
            </View>
          ))}
        </View>
      </View>
    </Frame>
  );
}
