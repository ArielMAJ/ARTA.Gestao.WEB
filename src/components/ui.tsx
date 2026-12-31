import { useTranslation } from "react-i18next";
import Feather from "@expo/vector-icons/Feather";
import {
  ComponentProps,
  ComponentRef,
  ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  Text as NativeText,
  TextInput,
  TextInputProps,
  TextProps as NativeTextProps,
  TextStyle,
  View,
  ViewStyle,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ApiError } from "@/lib/api";
import { useBarHeight, useBarRoom, useIsUnderBar } from "@/lib/bar";
import { clock } from "@/lib/email-wait";
import {
  RADIUS,
  Theme,
  font,
  useControlHeight,
  useIsWide,
  useTheme,
} from "@/lib/theme";
import { Actions } from "./Actions";
import { Toasts } from "./Toasts";
import { useOwnFocus } from "@/lib/focus";
import { useVisibleArea } from "@/lib/visible-area";
import { useWayBack } from "@/lib/way-back";
import {
  Morph,
  Reveal,
  Stays,
  Swap,
  Thumb,
  softColor,
  TALLEST,
  useRise,
  useSlide,
  useSmooth,
  useStays,
} from "./motion";

/** A word and what it means */
export interface Term {
  title: string;
  text: string;
}

/** The words that the app explains, in the language of the person. */
export function useTerm() {
  const { t } = useTranslation();
  return (
    name: "form" | "partner" | "status" | "price" | "agreed" | "extra"
  ): Term => ({
    title: t(`terms.${name}.title`),
    text: t(`terms.${name}.text`),
  });
}

export type IconName = ComponentProps<typeof Feather>["name"];

const ICON = 16;

export function Icon({
  name,
  size = ICON,
  color,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  const theme = useTheme();
  return <Feather name={name} size={size} color={color ?? theme.ink} />;
}

const TEXT_STYLES = {
  title: { fontFamily: font.bold, fontSize: 26, lineHeight: 32 },
  heading: { fontFamily: font.bold, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 21 },
  strong: { fontFamily: font.medium, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: font.regular, fontSize: 13, lineHeight: 17 },
  /** Prices, plates and distances */
  figure: { fontFamily: font.figure, fontSize: 17, lineHeight: 22 },
} satisfies Record<string, TextStyle>;

export interface TextProps extends NativeTextProps {
  kind?: keyof typeof TEXT_STYLES;
  tone?: keyof Theme;
}

export function Text({
  kind = "body",
  tone = "ink",
  style,
  ...props
}: TextProps) {
  const theme = useTheme();
  return (
    <NativeText
      {...props}
      style={[TEXT_STYLES[kind], { color: theme[tone] }, style]}
    />
  );
}

const TIP_WIDTH = 288;

/** A small question mark that explains the word next to it. */
export function Tip({ about, color }: { about: Term; color?: string }) {
  const { t } = useTranslation();
  const { title, text } = about;
  const theme = useTheme();
  const screen = useWindowDimensions();
  const button = useRef<ComponentRef<typeof View>>(null);
  const [at, setAt] = useState<{ x: number; y: number; size: number } | null>(
    null
  );
  const open = () =>
    button.current?.measureInWindow((x, y, width, height) =>
      setAt({ x: x + width / 2, y, size: height })
    );
  const below = at !== null && at.y < screen.height * 0.6;
  return (
    <>
      <Pressable
        ref={button}
        accessibilityRole="button"
        accessibilityLabel={t("common.whatIsThis", { title })}
        hitSlop={12}
        onPress={open}
        style={{ alignSelf: "center" }}
      >
        <Icon name="help-circle" size={14} color={color ?? theme.muted} />
      </Pressable>
      <Modal
        visible={at !== null}
        transparent
        animationType="none"
        onRequestClose={() => setAt(null)}
      >
        <Pressable
          accessibilityLabel={t("common.close")}
          onPress={() => setAt(null)}
          style={{ flex: 1 }}
        >
          {at && (
            <View
              accessibilityLiveRegion="polite"
              style={{
                position: "absolute",
                left: Math.max(
                  8,
                  Math.min(at.x - TIP_WIDTH / 2, screen.width - TIP_WIDTH - 8)
                ),
                ...(below
                  ? { top: at.y + at.size + 6 }
                  : { bottom: screen.height - at.y + 6 }),
                width: TIP_WIDTH,
                padding: 12,
                gap: 4,
                borderRadius: RADIUS.control,
                backgroundColor: theme.action,
              }}
            >
              <Text kind="strong" tone="onAction">
                {title}
              </Text>
              <Text tone="onAction">{text}</Text>
            </View>
          )}
        </Pressable>
      </Modal>
    </>
  );
}

/** A piece of text followed by its explanation. */
export function Label({ children, tip, ...props }: TextProps & { tip?: Term }) {
  if (!tip) return <Text {...props}>{children}</Text>;
  return (
    <Row gap={5} style={{ flexShrink: 1 }}>
      <Text {...props} style={[{ flexShrink: 1 }, props.style]}>
        {children}
      </Text>
      <Tip about={tip} />
    </Row>
  );
}

export function Row({
  children,
  style,
  gap = 8,
  wrap,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  gap?: number;
  wrap?: boolean;
}) {
  return (
    <View
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          gap,
          flexWrap: wrap ? "wrap" : "nowrap",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export interface Brand {
  fill: string;
  line: string;
  ink: string;
  font?: string;
}

export function Button({
  label,
  spoken = label,
  icon,
  mark,
  brand,
  onPress,
  kind = "quiet",
  disabled,
  busy,
  iconOnly,
  roomy,
  wait = 0,
  round,
  small,
  tone,
  expanded,
  faces,
  isLink,
}: {
  label: string;
  /** For screen readers, when many in the same page have the same label */
  spoken?: string;
  icon?: IconName;
  /** In the place of the icon, such as the one of a company */
  mark?: ReactNode;
  /** The colors and the font that a company asks for in its own button */
  brand?: Brand;
  onPress?: () => void;
  kind?: "main" | "quiet" | "danger";
  disabled?: boolean;
  busy?: boolean;
  /** The label is still read by screen readers */
  iconOnly?: boolean;
  /** For pages with a single thing to do */
  roomy?: boolean;
  /** Seconds until it can be pressed, which it counts */
  wait?: number;
  /** For an icon inside of a box that already has a border. Only the main one is filled */
  round?: boolean;
  /** Of a group, in `Actions`. Only the main one is filled, and the others are words */
  small?: boolean;
  /** For what is there but isn't expected, such as giving up. Only in a small one */
  tone?: "muted";
  /** For one that opens a menu */
  expanded?: boolean;
  /** It only opens another page */
  isLink?: boolean;
  /** Everything it can show, when it answers in its own place. `label` is the one now */
  faces?: { label: string; icon: IconName }[];
}) {
  const theme = useTheme();
  const height = useControlHeight();
  const inactive = disabled || busy || wait > 0;
  const color = brand
    ? brand.ink
    : kind === "main"
      ? theme.onFill
      : kind === "danger"
        ? small
          ? theme.surface
          : theme.danger
        : tone === "muted"
          ? theme.muted
          : theme.ink;
  const isFilled = kind === "main" || (!!small && kind === "danger");
  /** Only the icon, without a box around it */
  const isBare = (!!iconOnly || !!small) && !isFilled;
  const name = (shown: string) => (
    <Text
      kind={small && !isFilled ? "body" : "strong"}
      style={[
        { color },
        roomy && { fontSize: 16, lineHeight: 22 },
        !!brand?.font && { fontFamily: brand.font },
      ]}
      numberOfLines={1}
    >
      {shown}
    </Text>
  );
  const content = (
    <>
      {busy ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        (mark ??
        (!faces && icon && (
          <Icon name={icon} size={round ? 20 : undefined} color={color} />
        )))
      )}
      {faces ? (
        <Morph names={faces.map((face) => face.label)} shown={label}>
          {(shown) => (
            <Row gap={6}>
              <Icon
                name={faces.find((face) => face.label === shown)!.icon}
                color={color}
              />
              {!iconOnly && name(shown)}
            </Row>
          )}
        </Morph>
      ) : (
        !iconOnly && <Swap text={label}>{name}</Swap>
      )}
      <Countdown seconds={wait} color={color} />
    </>
  );
  const said = {
    accessibilityRole: isLink ? ("link" as const) : ("button" as const),
    accessibilityLabel: spoken,
    "aria-disabled": inactive,
    "aria-busy": busy,
    "aria-expanded": expanded,
    disabled: inactive,
    onPress,
  };
  if (small) {
    return (
      <Pressable
        {...said}
        style={{
          maxWidth: "100%",
          // All of what a finger needs, without taking more of the page than it shows
          paddingVertical: (height - SMALL) / 2,
          marginVertical: (SMALL - height) / 2,
          opacity: inactive ? 0.5 : 1,
        }}
      >
        {(state) => (
          <View
            style={{
              minHeight: SMALL,
              paddingHorizontal: isFilled ? 16 : 12,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              borderRadius: SMALL / 2,
              backgroundColor: isFilled
                ? kind === "danger"
                  ? theme.danger
                  : theme.fill
                : isTouched(state)
                  ? theme.sunken
                  : "transparent",
              opacity: isFilled && state.pressed ? 0.8 : 1,
            }}
          >
            {content}
          </View>
        )}
      </Pressable>
    );
  }
  return (
    <Pressable
      {...said}
      style={(state) => ({
        minHeight: roomy ? 50 : height,
        minWidth: height,
        maxWidth: "100%",
        paddingHorizontal: round ? 0 : iconOnly ? 8 : 14,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: brand ? 10 : 6,
        borderRadius: round ? height / 2 : roomy ? 10 : RADIUS.control,
        borderWidth: isFilled || isBare ? 0 : 1,
        borderColor: brand ? brand.line : theme.line,
        backgroundColor: brand
          ? brand.fill
          : kind === "main"
            ? theme.fill
            : isBare
              ? isTouched(state) && !round
                ? theme.sunken
                : "transparent"
              : theme.surface,
        opacity: inactive ? 0.5 : state.pressed ? 0.75 : 1,
        ...(round && FADES),
      })}
    >
      {content}
    </Pressable>
  );
}

/** The height that shows. Pressing around it also works */
const SMALL = 34;
/** The mouse is only known on the web */
const isTouched = (state: { pressed: boolean; hovered?: boolean }) =>
  state.pressed || !!state.hovered;

/** Only on the web, from one state to the other */
const FADES = Platform.select({
  web: { transitionProperty: "opacity", transitionDuration: "180ms" } as object,
});
const COUNTDOWN_WIDTH = 42;

/** Beside the name of a button. It opens and closes little by little. */
function Countdown({ seconds, color }: { seconds: number; color: string }) {
  const open = useSmooth(seconds > 0 ? 1 : 0);
  // While it closes, the last one that it had
  const last = useRef(0);
  if (seconds > 0) last.current = seconds;
  if (!last.current) return null;
  return (
    <Animated.View
      aria-hidden
      style={{
        overflow: "hidden",
        opacity: open,
        // With the space that the button leaves between its parts
        marginLeft: open.interpolate({
          inputRange: [0, 1],
          outputRange: [-6, 0],
        }),
        width: open.interpolate({
          inputRange: [0, 1],
          outputRange: [0, COUNTDOWN_WIDTH],
        }),
      }}
    >
      <Text
        numberOfLines={1}
        style={{
          width: COUNTDOWN_WIDTH,
          color,
          fontVariant: ["tabular-nums"],
        }}
      >
        {clock(seconds || 1)}
      </Text>
    </Animated.View>
  );
}

export function Panel({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: theme.surface,
          borderRadius: RADIUS.panel,
          borderWidth: 1,
          borderColor: theme.edge,
          padding: 16,
          gap: 12,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Field({
  label,
  name = label,
  tip,
  hint,
  error,
  before,
  after,
  style,
  ...props
}: TextInputProps & {
  label?: string;
  /** For screen readers, when there is no label */
  name?: string;
  tip?: Term;
  hint?: string;
  error?: string;
  /** Inside, at the beginning, such as "R$" */
  before?: string;
  /** Inside, at the end: a button */
  after?: ReactNode;
}) {
  const theme = useTheme();
  const height = useControlHeight();
  const [beforeWidth, setBeforeWidth] = useState(0);
  const fontSize = useIsWide() ? 15 : 16;
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 4 }} {...marked(error)}>
      {label && (
        <Label kind="strong" tip={tip}>
          {label}
        </Label>
      )}
      <View style={{ justifyContent: "center" }}>
        <TextInput
          accessibilityLabel={name}
          placeholderTextColor={theme.muted}
          {...props}
          onFocus={(event) => {
            setFocused(true);
            props.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            props.onBlur?.(event);
          }}
          style={[
            TEXT_STYLES.body,
            {
              // With less, phones bring the page closer when it is pressed
              fontSize,
              color: theme.ink,
              backgroundColor: theme.sunken,
              borderWidth: 1,
              borderColor: error
                ? theme.danger
                : focused
                  ? theme.accent
                  : theme.line,
              borderRadius: RADIUS.control,
              minHeight: height,
              paddingLeft: before ? 16 + beforeWidth : 10,
              paddingRight: after ? 36 : 10,
              paddingVertical: 6,
            },
            style,
          ]}
        />
        {before && (
          <Text
            aria-hidden
            tone="muted"
            onLayout={({ nativeEvent }) =>
              setBeforeWidth(nativeEvent.layout.width)
            }
            style={{ position: "absolute", left: 11, pointerEvents: "none" }}
          >
            {before}
          </Text>
        )}
        {after && (
          <View style={{ position: "absolute", right: 0 }}>{after}</View>
        )}
      </View>
      <Reveal open={!!(error || hint)} gap={4}>
        <Text kind="small" tone={error ? "danger" : "muted"}>
          {error ?? hint}
        </Text>
      </Reveal>
    </View>
  );
}

/** The name on the left and the number on the right, so many fit in a screen. */
export function NumberField({
  label,
  tip,
  hint,
  value,
  onChange,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  step = 1,
  width = 64,
}: {
  label: string;
  tip?: Term;
  hint?: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Of the number, for the ones with many digits */
  width?: number;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const height = useControlHeight();
  const wide = useIsWide();
  const [draft, setDraft] = useState<string | null>(null);
  const change = (next: number) =>
    onChange(Math.min(max, Math.max(min, Math.round(next / step) * step)));
  const button = (icon: IconName, name: string, next: number, off: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      aria-disabled={off}
      disabled={off}
      onPress={() => change(next)}
      style={{
        width: height,
        height: height - 2,
        alignItems: "center",
        justifyContent: "center",
        opacity: off ? 0.3 : 1,
      }}
    >
      <Icon name={icon} />
    </Pressable>
  );
  return (
    <Row gap={12}>
      <View style={{ flex: 1 }}>
        <Label kind="strong" tip={tip}>
          {label}
        </Label>
        {hint && (
          <Text kind="small" tone="muted">
            {hint}
          </Text>
        )}
      </View>
      <Row
        gap={0}
        style={{
          borderWidth: 1,
          borderColor: draft === null ? theme.line : theme.accent,
          borderRadius: RADIUS.control,
          backgroundColor: theme.sunken,
        }}
      >
        {button(
          "minus",
          t("common.less", { label }),
          value - step,
          value <= min
        )}
        <TextInput
          accessibilityLabel={label}
          keyboardType="number-pad"
          selectTextOnFocus
          value={draft ?? String(value)}
          onFocus={() => setDraft(String(value))}
          onChangeText={setDraft}
          onBlur={() => {
            const number = Number(draft);
            if (draft?.trim() && Number.isFinite(number)) change(number);
            setDraft(null);
          }}
          style={[
            TEXT_STYLES.strong,
            {
              fontSize: wide ? 15 : 16,
              width,
              height: height - 2,
              padding: 0,
              textAlign: "center",
              color: theme.ink,
            },
          ]}
        />
        {button(
          "plus",
          t("common.more", { label }),
          value + step,
          value >= max
        )}
      </Row>
    </Row>
  );
}

export interface Option<T extends string | number> {
  value: T;
  label: string;
  /** In lists, before the label */
  picture?: ReactNode;
  /** In lists, what it means */
  hint?: string;
}

/** A few options, all visible: press one, or drag the chosen one. */
export function Choice<T extends string | number>({
  label,
  name = label,
  tip,
  options,
  value,
  onChange,
}: {
  label?: string;
  /** For screen readers, when there is no label */
  name?: string;
  tip?: Term;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const theme = useTheme();
  const height = useControlHeight();
  const slide = useSlide({
    index: options.findIndex((option) => option.value === value),
    count: options.length,
    onChange: (index) => onChange(options[index].value),
  });
  return (
    <View style={{ gap: 4 }}>
      {label && (
        <Label kind="strong" tip={tip}>
          {label}
        </Label>
      )}
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={name}
        {...slide.around}
        style={[
          slide.around.style,
          {
            backgroundColor: theme.ground,
            borderRadius: RADIUS.control + 2,
            borderWidth: 1,
            borderColor: theme.edge,
            padding: 3,
          },
        ]}
      >
        <View style={{ flexDirection: "row" }} {...slide.row}>
          <Thumb
            position={slide.position}
            count={options.length}
            style={{
              borderRadius: RADIUS.control - 1,
              borderWidth: 1,
              borderColor: theme.line,
              backgroundColor: theme.surface,
            }}
          />
          {options.map((option, index) => {
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                aria-checked={option.value === value}
                onPress={slide.pressed(() => onChange(option.value))}
                style={{
                  flex: 1,
                  minHeight: height - 6,
                  paddingHorizontal: 8,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  kind="strong"
                  numberOfLines={1}
                  tone={index === slide.shown ? "ink" : "muted"}
                  style={softColor}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

/** One of some options that filter a list. */
export function Chip({
  label,
  on,
  onPress,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const height = useControlHeight();
  return (
    <Pressable
      accessibilityRole="button"
      aria-pressed={on}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: height,
        paddingHorizontal: 14,
        justifyContent: "center",
        borderRadius: height / 2,
        borderWidth: 1,
        borderColor: on ? theme.fill : theme.line,
        backgroundColor: on ? theme.fill : theme.surface,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Text kind="strong" tone={on ? "onFill" : "ink"} style={softColor}>
        {label}
      </Text>
    </Pressable>
  );
}

/** To be found when something is wrong with it. Only on the web. */
const marked = (error?: string) =>
  (error ? { dataSet: { problem: "yes" } } : {}) as object;

/** Without accents or capitals, to look for something */
const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** Many options, chosen from a list. */
export function Select<T extends string | number>({
  label,
  tip,
  options,
  value,
  onChange,
  placeholder,
  addNew,
  search,
  error,
}: {
  label: string;
  tip?: Term;
  options: Option<T>[];
  value: T | null | undefined;
  onChange: (value: T) => void;
  placeholder?: string;
  /** The last option, for what isn't there yet */
  addNew?: { label: string; onPress: () => void };
  /** For long lists: what the field to look for one says, and when there is none */
  search?: { label: string; none: string };
  error?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const height = useControlHeight();
  const [open, setOpen] = useState(false);
  const [looked, setLooked] = useState("");
  const chosen = options.find((option) => option.value === value);
  const found = looked.trim()
    ? options.filter((option) => plain(option.label).includes(plain(looked)))
    : options;
  return (
    <View style={{ gap: 4 }} {...marked(error)}>
      <Label kind="strong" tip={tip}>
        {label}
      </Label>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${chosen?.label ?? placeholder ?? t("common.chooseOne")}`}
        onPress={() => {
          setLooked("");
          setOpen(true);
        }}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          minHeight: height,
          paddingHorizontal: 10,
          borderRadius: RADIUS.control,
          borderWidth: 1,
          borderColor: error ? theme.danger : theme.line,
          backgroundColor: theme.sunken,
        }}
      >
        {chosen?.picture}
        <Text
          style={{ flex: 1 }}
          tone={chosen ? "ink" : "muted"}
          numberOfLines={1}
        >
          {chosen?.label ?? placeholder ?? t("common.chooseOne")}
        </Text>
        <Icon name="chevron-down" />
      </Pressable>
      <Reveal open={!!error} gap={4}>
        <Text kind="small" tone="danger">
          {error}
        </Text>
      </Reveal>
      <Sheet
        title={label}
        open={open}
        onClose={() => setOpen(false)}
        scrolls={false}
      >
        {search && (
          <Field
            name={search.label}
            placeholder={search.label}
            autoCorrect={false}
            value={looked}
            onChangeText={setLooked}
          />
        )}
        <FlatList
          data={found}
          keyExtractor={(option) => String(option.value)}
          keyboardShouldPersistTaps="handled"
          // The same height with a few and with many, so that nothing jumps
          style={search && { height: 420, flexShrink: 1 }}
          ListEmptyComponent={
            search && (
              <Text tone="muted" style={{ paddingVertical: 12 }}>
                {search.none}
              </Text>
            )
          }
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onChange(item.value);
                setOpen(false);
              }}
              style={{
                minHeight: height + 4,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                borderBottomWidth: 1,
                borderColor: theme.line,
              }}
            >
              {item.picture}
              <View style={{ flex: 1, paddingVertical: item.hint ? 9 : 0 }}>
                <Text kind={item.hint ? "strong" : undefined}>
                  {item.label}
                </Text>
                {!!item.hint && (
                  <Text kind="small" tone="muted">
                    {item.hint}
                  </Text>
                )}
              </View>
              {item.value === value && <Icon name="check" />}
            </Pressable>
          )}
        />
        {addNew && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={addNew.label}
            onPress={() => {
              setOpen(false);
              addNew.onPress();
            }}
            style={{
              minHeight: height + 4,
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
            }}
          >
            <Icon name="plus" color={theme.accent} />
            <Text kind="strong" tone="accent">
              {addNew.label}
            </Text>
          </Pressable>
        )}
      </Sheet>
    </View>
  );
}

export function Toggle({
  label,
  tip,
  hint,
  value,
  onChange,
}: {
  label: string;
  tip?: Term;
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const height = useControlHeight();
  return (
    <Row gap={5}>
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel={label}
        aria-checked={value}
        onPress={() => onChange(!value)}
        style={{
          flexDirection: "row",
          flexShrink: 1,
          gap: 10,
          minHeight: height,
          paddingVertical: 3,
          alignItems: "center",
        }}
      >
        <Switch on={value} />
        <View style={{ flexShrink: 1 }}>
          <Text kind="strong">{label}</Text>
          {hint && (
            <Text kind="small" tone="muted">
              {hint}
            </Text>
          )}
        </View>
      </Pressable>
      {tip && <Tip about={tip} />}
    </Row>
  );
}

/** Drawn, as the pressable around it is what is pressed and read aloud. */
function Switch({ on }: { on: boolean }) {
  const theme = useTheme();
  const position = useSmooth(on ? 1 : 0);
  return (
    <Animated.View
      style={{
        width: 36,
        height: 22,
        padding: 3,
        borderRadius: 11,
        backgroundColor: position.interpolate({
          inputRange: [0, 1],
          outputRange: [theme.waiting, theme.fill],
        }),
      }}
    >
      <Animated.View
        style={{
          width: 16,
          height: 16,
          borderRadius: 8,
          marginLeft: position.interpolate({
            inputRange: [0, 1],
            outputRange: [0, 14],
          }),
          backgroundColor: position.interpolate({
            inputRange: [0, 1],
            outputRange: [theme.surface, theme.onFill],
          }),
        }}
      />
    </Animated.View>
  );
}

/** The first letters of a name, in a circle. */
export function Avatar({
  name,
  size = 34,
  photo,
}: {
  name: string;
  size?: number;
  /** Over the letters, which stay when it can't be loaded */
  photo?: string;
}) {
  const theme = useTheme();
  const [isLoaded, setIsLoaded] = useState(false);
  const seen = useSmooth(isLoaded ? 1 : 0);
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = [words[0], words.length > 1 ? words[words.length - 1] : ""]
    .map((word) => word?.[0] ?? "")
    .join("")
    .toUpperCase();
  return (
    <View
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: theme.accentSoft,
      }}
    >
      {letters ? (
        <Text
          kind="strong"
          style={{ fontSize: size * 0.38, lineHeight: size * 0.5 }}
        >
          {letters}
        </Text>
      ) : (
        <Icon name="user" size={size * 0.5} />
      )}
      {photo && (
        <Animated.Image
          source={{ uri: photo }}
          onLoad={() => setIsLoaded(true)}
          style={{
            position: "absolute",
            width: size,
            height: size,
            borderRadius: size / 2,
            opacity: seen,
          }}
        />
      )}
    </View>
  );
}

export function Checkbox({ on }: { on: boolean }) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: 18,
        height: 18,
        borderRadius: 5,
        borderWidth: 1.5,
        borderColor: on ? theme.fill : theme.waiting,
        backgroundColor: on ? theme.fill : "transparent",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {on && <Icon name="check" size={13} color={theme.onFill} />}
    </View>
  );
}

/** How far a dialog in the middle of a large screen comes from */
const NEAR = 28;

/**
 * Over the page. On a phone it goes up from the bottom, and closes going down, also by
 * dragging its top. One that is only there while it is open goes inside of `Leaving`.
 */
/** At its beginning, a finger moves the sheet and not what is inside */
const NO_BOUNCE = Platform.select({
  web: { overscrollBehavior: "none" } as object,
});

export function Sheet({
  title,
  open: isAsked,
  isNext,
  onClose,
  children,
  footer,
  action,
  scrolls = true,
}: {
  title: string;
  open: boolean;
  /** It takes the place of another one, without going up again */
  isNext?: boolean;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** Beside the title */
  action?: ReactNode;
  /** False when what is inside already scrolls */
  scrolls?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const wide = useIsWide();
  const insets = useSafeAreaInsets();
  const open = useStays() && isAsked;
  const screen = useWindowDimensions().height;
  const around = useRef(screen);
  const rise = useRise({
    open,
    isNext,
    canDrag: !wide,
    around,
    onClose,
  });
  const { isPresent, down, tall, setSheet } = rise;
  const { height, onLayout, handle, pressed } = rise;
  const own = useOwnFocus(isPresent);
  const hold = useCallback(
    (sheet: unknown) => {
      own?.(sheet);
      setSheet(sheet);
    },
    [own, setSheet]
  );
  const area = useVisibleArea(isPresent);
  useEffect(() => {
    around.current = area?.height ?? screen;
  });
  // While it leaves it shows what it had, and not what is left after it closed
  const now = { title, action, children, footer };
  const last = useRef(now);
  useEffect(() => {
    if (open) last.current = now;
  });
  const shown = open ? now : last.current;
  const close = () => {
    if (open) onClose();
  };
  const seen = down.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  return (
    <Modal
      visible={isPresent}
      transparent
      animationType="none"
      onRequestClose={close}
    >
      <Stays>
        <View
          pointerEvents={open ? "auto" : "none"}
          style={[
            // Only what the keyboard and the bars of the browser leave to see
            area
              ? { position: "absolute", left: 0, right: 0, ...area }
              : { flex: 1 },
            {
              justifyContent: wide ? "center" : "flex-end",
              alignItems: "center",
            },
          ]}
        >
          <Animated.View
            style={{ position: "absolute", inset: 0, opacity: seen }}
          >
            <Pressable
              accessibilityLabel={t("common.close")}
              onPress={close}
              style={{ flex: 1, backgroundColor: "#0C121899" }}
            />
          </Animated.View>
          <Animated.View
            ref={hold}
            testID="sheet"
            {...{ dataSet: { anywhere: "" } }}
            accessibilityViewIsModal
            onLayout={onLayout}
            style={{
              opacity: wide ? seen : 1,
              transform: [
                {
                  translateY: down.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, wide ? NEAR : height],
                  }),
                },
              ],
              width: "100%",
              maxWidth: 560,
              minHeight: wide ? 0 : tall,
              maxHeight: `${TALLEST * 100}%`,
              backgroundColor: theme.surface,
              borderTopLeftRadius: 18,
              borderTopRightRadius: 18,
              borderBottomLeftRadius: wide ? 18 : 0,
              borderBottomRightRadius: wide ? 18 : 0,
              padding: wide ? 20 : 16,
              paddingBottom: (wide ? 20 : 14) + insets.bottom,
              gap: wide ? 14 : 12,
            }}
          >
            <View
              {...(wide ? undefined : handle)}
              style={[
                // All of the top, up to its sides
                !wide && { margin: -16, marginBottom: -12, padding: 16 },
                !wide && { paddingBottom: 12 },
                !wide && handle.style,
              ]}
            >
              {!wide && (
                <View
                  aria-hidden
                  style={{
                    position: "absolute",
                    top: 6,
                    alignSelf: "center",
                    width: 36,
                    height: 4,
                    borderRadius: 2,
                    backgroundColor: theme.line,
                  }}
                />
              )}
              <Row style={{ justifyContent: "space-between" }}>
                <Text
                  kind="heading"
                  accessibilityRole="header"
                  style={{ flex: 1 }}
                >
                  {shown.title}
                </Text>
                {shown.action}
                <Button
                  iconOnly
                  icon="x"
                  label={t("common.close")}
                  onPress={pressed(close)}
                />
              </Row>
            </View>
            {scrolls ? (
              <ScrollView
                keyboardShouldPersistTaps="handled"
                // With room around for the line of the field that is chosen, which
                // would be cut at the sides
                style={{
                  flexGrow: 1,
                  flexShrink: 1,
                  margin: -6,
                  ...NO_BOUNCE,
                }}
                contentContainerStyle={{ gap: 12, padding: 6 }}
              >
                {shown.children}
              </ScrollView>
            ) : (
              <View style={{ flexGrow: 1, flexShrink: 1 }}>
                {shown.children}
              </View>
            )}
            {shown.footer}
          </Animated.View>
          {/* On the web they are already over everything */}
          {isPresent && Platform.OS !== "web" && <Toasts />}
        </View>
      </Stays>
    </Modal>
  );
}

export function ConfirmSheet({
  title,
  message,
  action,
  open,
  busy,
  isSafe,
  onConfirm,
  onClose,
}: {
  title: string;
  message: string;
  action: string;
  open: boolean;
  busy?: boolean;
  /** Nothing is lost with it */
  isSafe?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Sheet
      title={title}
      open={open}
      onClose={onClose}
      footer={
        <Actions
          main={{
            kind: isSafe ? "main" : "danger",
            label: action,
            busy,
            onPress: onConfirm,
          }}
          others={[{ label: t("common.keepIt"), onPress: onClose }]}
        />
      }
    >
      <Text>{message}</Text>
    </Sheet>
  );
}

export function Notice({
  tone = "danger",
  children,
}: {
  tone?: "danger" | "late" | "muted" | "income" | "accent";
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: "row",
        gap: 8,
        padding: 12,
        borderRadius: RADIUS.control,
        // Only a hint of the color, on top of whatever is behind
        backgroundColor: `${theme[tone]}1A`,
      }}
    >
      <Icon
        name={
          tone === "muted" || tone === "accent"
            ? "info"
            : tone === "income"
              ? "check-circle"
              : "alert-triangle"
        }
        color={theme[tone]}
      />
      <Text style={{ flex: 1 }}>{children}</Text>
    </View>
  );
}

export function Empty({
  title,
  message,
  children,
}: {
  title?: string;
  message: string;
  children?: ReactNode;
}) {
  return (
    <Panel style={{ padding: 20, alignItems: "flex-start" }}>
      {title && <Text kind="heading">{title}</Text>}
      <Text tone="muted" style={{ maxWidth: 520 }}>
        {message}
      </Text>
      {children}
    </Panel>
  );
}

export function Loading({ label }: { label: string }) {
  const theme = useTheme();
  return (
    <Row style={{ padding: 24, justifyContent: "center" }}>
      <ActivityIndicator color={theme.ink} />
      <Text tone="muted">{label}</Text>
    </Row>
  );
}

/** Loading, failed or ready: the three states of anything that is fetched. */
export function Fetched<T>({
  query,
  placeholder,
  children,
}: {
  query: {
    data: T | undefined;
    error: Error | null;
    refetch: () => unknown;
  };
  /** The shape of what is coming */
  placeholder?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  const { t } = useTranslation();
  if (query.data !== undefined) return <>{children(query.data)}</>;
  // The same for what doesn't exist and for what is of someone else
  if (query.error instanceof ApiError && query.error.code === "NOT_FOUND") {
    return <NotHere />;
  }
  if (query.error) {
    return (
      <Panel>
        <Notice>{query.error.message}</Notice>
        <Row>
          <Button
            icon="refresh-cw"
            label={t("common.tryAgain")}
            onPress={() => query.refetch()}
          />
        </Row>
      </Panel>
    );
  }
  return <>{placeholder ?? <Loading label={t("common.loading")} />}</>;
}

function NotHere() {
  const { t } = useTranslation();
  return (
    <Panel style={{ alignItems: "center", gap: 10, paddingVertical: 36 }}>
      <Icon name="lock" size={26} />
      <Text kind="heading" style={{ textAlign: "center" }}>
        {t("notHere.title")}
      </Text>
      <Text tone="muted" style={{ textAlign: "center", maxWidth: 460 }}>
        {t("notHere.text")}
      </Text>
    </Panel>
  );
}

/** For what is read or filled in from top to bottom, which would be too long in a line */
const NARROW = { panels: 560, form: 760 };
/** So that the column doesn't move sideways when the page gets a scroll bar. Only on the web */
const steady = Platform.select({
  web: { scrollbarGutter: "stable both-edges" } as object,
});

export function Screen({
  title,
  tip,
  subtitle,
  actions,
  main,
  children,
  footer,
  full,
  narrow,
  fills,
  upTo,
  endsAt,
  top,
  mark,
  onBack,
}: {
  title: string;
  /** Instead of the page where it is inside of. Null when there is nowhere to go back */
  onBack?: (() => void) | null;
  /** Before the title, such as the one of the company */
  mark?: ReactNode;
  /** Over the title, such as the company on a phone */
  top?: ReactNode;
  tip?: Term;
  subtitle?: string;
  actions?: ReactNode;
  /** What people come here to do. On a phone it stays by the thumb, or at the top when
   * the glass bar is there */
  main?: { icon: IconName; label: string; onPress: () => void };
  children: ReactNode;
  /** Stays visible below the content */
  footer?: ReactNode;
  /** For maps and charts, which use all the room there is */
  full?: boolean;
  /** A single column in the middle, with the title in line with it */
  narrow?: keyof typeof NARROW;
  /** At least as tall as the window, for something inside to use what is left of it */
  fills?: boolean;
  /** Offers to go up to here, once it is out of sight on a phone */
  upTo?: { y: number; label: string };
  /** How many things were said in this page. It goes to its end when there are more */
  endsAt?: number;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const usual = useWayBack(useIsWide());
  const back = onBack === undefined ? usual : onBack;
  const height = useControlHeight();
  const page = useRef<ComponentRef<typeof ScrollView>>(null);
  const seen = useRef(0);
  const [isPast, setIsPast] = useState(false);
  const wide = useIsWide();
  const around = wide ? (full ? 16 : 28) : 14;
  /** The buttons take the room of the text */
  const isTight = !wide && !!actions && !mark;
  // Over the glass bar it would be too high, and one more thing above the assistant
  const isUnderBar = useIsUnderBar();
  const isOnTop = main && !wide && isUnderBar;
  const floats = main && !wide && !isOnTop;
  const barRoom = useBarRoom();
  return (
    <View style={{ flex: 1, backgroundColor: theme.ground }}>
      <ScrollView
        ref={page}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={50}
        onContentSizeChange={
          endsAt === undefined
            ? undefined
            : () => {
                if (endsAt > Math.max(seen.current, 1)) {
                  page.current?.scrollToEnd({ animated: seen.current > 0 });
                }
                seen.current = endsAt;
              }
        }
        onScroll={
          upTo &&
          (({ nativeEvent }) => setIsPast(nativeEvent.contentOffset.y > upTo.y))
        }
        // Without its own layer, so that something inside can cover the whole screen
        style={[
          Platform.OS === "web" && { transform: "none" },
          narrow && steady,
        ]}
        contentContainerStyle={{
          padding: around,
          paddingTop: around + insets.top,
          paddingBottom: (upTo || floats ? 84 : 28) + barRoom,
          alignItems: "center",
          flexGrow: fills ? 1 : undefined,
        }}
      >
        <View
          style={{
            flexGrow: fills ? 1 : undefined,
            width: "100%",
            maxWidth: narrow ? NARROW[narrow] : full ? 1600 : 1160,
            gap: 14,
          }}
        >
          {top}
          <Row gap={mark && wide ? 14 : 8} wrap={!wide}>
            {back && (
              // The arrow is in line with what is under it
              <View style={{ marginLeft: (ICON - height) / 2 }}>
                <Button
                  iconOnly
                  icon="arrow-left"
                  label={t("common.back")}
                  onPress={back}
                />
              </View>
            )}
            {mark}
            <View style={{ flex: 1, minWidth: mark ? 100 : 150 }}>
              <Label
                kind="title"
                accessibilityRole="header"
                tip={tip}
                numberOfLines={2}
                // By a button, a long name would take half of a phone
                style={!wide && back && { fontSize: 19, lineHeight: 24 }}
              >
                {title}
              </Label>
              {subtitle && !isTight && <Text tone="muted">{subtitle}</Text>}
            </View>
            {(actions || isOnTop || (main && wide)) && (
              <Row wrap gap={6}>
                {actions}
                {isOnTop && <View style={{ width: ROUND, height: ROUND }} />}
                {main && wide && <Button kind="main" {...main} />}
              </Row>
            )}
          </Row>
          {subtitle && isTight && <Text tone="muted">{subtitle}</Text>}
          {children}
        </View>
      </ScrollView>
      {upTo && (
        <UpButton
          open={isPast}
          label={upTo.label}
          onPress={() =>
            page.current?.scrollTo({ y: upTo.y - 44, animated: true })
          }
        />
      )}
      {isOnTop && (
        // It stays there while the page goes under it
        <View
          style={{
            position: "absolute",
            top: around + insets.top,
            right: around,
          }}
        >
          <RoundButton {...main} />
        </View>
      )}
      {floats && (
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            left: 14,
            right: 14,
            bottom: 16,
            flexDirection: "row",
            justifyContent: "flex-end",
            gap: 10,
          }}
        >
          <MainButton {...main} />
        </View>
      )}
      {footer}
    </View>
  );
}

const ROUND = 44;

/** The same, where there is only room for its icon. */
function RoundButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        width: ROUND,
        height: ROUND,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: ROUND / 2,
        backgroundColor: theme.fill,
        opacity: pressed ? 0.85 : 1,
        boxShadow: "0 2px 10px rgba(12, 18, 24, 0.2)",
      })}
    >
      <Icon name={icon} size={22} color={theme.onFill} />
    </Pressable>
  );
}

/** Over the page, where the thumb is. */
function MainButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        height: 50,
        paddingLeft: 16,
        paddingRight: 20,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderRadius: 25,
        backgroundColor: theme.fill,
        opacity: pressed ? 0.85 : 1,
        boxShadow: "0 3px 12px rgba(12, 18, 24, 0.28)",
      })}
    >
      <Icon name={icon} size={19} color={theme.onFill} />
      <Text kind="strong" tone="onFill" style={{ fontSize: 16 }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Round and small, over the end of the page. */
function UpButton({
  open,
  label,
  onPress,
}: {
  open: boolean;
  label: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  const shown = useSmooth(open ? 1 : 0);
  const barHeight = useBarHeight();
  return (
    <Animated.View
      pointerEvents={open ? "box-none" : "none"}
      aria-hidden={!open}
      style={{
        position: "absolute",
        bottom: 14 + barHeight,
        left: 0,
        right: 0,
        alignItems: "center",
        opacity: shown,
        transform: [
          {
            translateY: shown.interpolate({
              inputRange: [0, 1],
              outputRange: [16, 0],
            }),
          },
        ],
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={!open}
        onPress={onPress}
        style={({ pressed }) => ({
          width: 44,
          height: 44,
          borderRadius: 22,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.fill,
          opacity: pressed ? 0.8 : 1,
          boxShadow: "0 3px 12px rgba(12, 18, 24, 0.28)",
        })}
      >
        <Icon name="arrow-up" size={20} color={theme.onFill} />
      </Pressable>
    </Animated.View>
  );
}
