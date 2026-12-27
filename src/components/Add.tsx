import { router, usePathname } from "expo-router";
import {
  type ReactNode,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, View } from "react-native";
import { useFeature, useLimits } from "@/lib/me";
import type { Media } from "@/lib/media";
import { type Place, usePlaces } from "@/lib/place";
import { useReadings } from "@/lib/readings";
import { RADIUS, useIsWide, useTheme } from "@/lib/theme";
import { toast } from "@/lib/toasts";
import type { Expense } from "@/lib/types";
import { AiButton } from "./AiButton";
import { ExpenseSheet } from "./ExpenseForm";
import { Pulse, useMediaInput } from "./MediaButtons";
import { Appear, Going, Leaving } from "./motion";
import { PlaceChatOver } from "./PlaceChat";
import { useHasAssistant } from "./Places";
import { ByHand } from "./Welcome";
import { Label, Button, Icon, type IconName, Sheet, Text } from "./ui";

const SENDING_MS = 1000;

interface Add {
  /** Everything that can be written down */
  openMenu: () => void;
  /** Null for a new one */
  openExpense: (expense: Expense | null) => void;
  /** Where the person is, if the page has something to say. If not, in its own page.
   * Over that one, a new conversation */
  openAssistant: () => void;
  /** Opens it already recording */
  talk: () => void;
  /** What was asked of the assistant while it opens. Its page takes it */
  wish: Wish | null;
  takeWish: () => void;
  /** The conversation over the page */
  panel: Panel | null;
  openPanel: (place: Place, talks?: boolean) => void;
  closePanel: () => void;
}
interface Panel {
  place: Place;
  talks: boolean;
}
type Wish = "new" | "talk";

const AddContext = createContext<Add | null>(null);

export function useAdd(): Add {
  const add = useContext(AddContext);
  if (!add) throw new Error("useAdd needs an AddProvider");
  return add;
}

/** What opens over any page, so that writing something down is never far. */
export function AddProvider({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  const [expense, setExpense] = useState<Expense | "new" | null>(null);
  const [wish, setWish] = useState<Wish | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const { top } = usePlaces();
  const isThere = useRef(false);
  isThere.current = usePathname() === "/assistant";
  const add = useMemo(
    () => ({
      openMenu: () => setMenu(true),
      openExpense: (one: Expense | null) => {
        setMenu(false);
        setExpense(one ?? "new");
      },
      openAssistant: () => {
        const place = top();
        if (isThere.current) setWish("new");
        else if (place) setPanel({ place, talks: false });
        else router.navigate("/assistant");
      },
      talk: () => {
        const place = top();
        if (place && !isThere.current) return setPanel({ place, talks: true });
        setWish("talk");
        if (!isThere.current) router.navigate("/assistant");
      },
      wish,
      takeWish: () => setWish(null),
      panel,
      openPanel: (place: Place, talks = false) => setPanel({ place, talks }),
      closePanel: () => setPanel(null),
    }),
    [wish, panel, top]
  );
  return (
    <AddContext.Provider value={add}>
      {children}
      <Leaving>{menu && <AddMenu onClose={() => setMenu(false)} />}</Leaving>
      <Leaving>
        {expense && (
          <ExpenseSheet
            key={expense === "new" ? "new" : expense.id}
            expense={expense === "new" ? null : expense}
            onClose={() => setExpense(null)}
          />
        )}
      </Leaving>
      <PlaceChatOver />
    </AddContext.Provider>
  );
}

/** Only for who doesn't have the assistant. */
function AddMenu({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Sheet open title={t("add.title")} onClose={onClose}>
      <QuickAdd onDone={onClose} full />
    </Sheet>
  );
}

/** Where a list is still empty. */
export function BeginHere() {
  const { t } = useTranslation();
  const { openAssistant } = useAdd();
  if (!useHasAssistant()) return <QuickAdd />;
  return (
    <View style={{ gap: 6 }}>
      <AiButton wide label={t("assistant.open")} onPress={openAssistant} />
      <ByHand />
    </View>
  );
}

/**
 * The shortest ways in. With the AI, someone only speaks or takes a picture, and it finds
 * out by itself if it is a service, an expense or something to register.
 */
export function QuickAdd({
  onDone,
  full,
}: {
  onDone?: () => void;
  /** With everything, and not only the shortest one */
  full?: boolean;
}) {
  const { t } = useTranslation();
  const wide = useIsWide();
  const theme = useTheme();
  const canRead = useFeature("ai-capture");
  const { openExpense } = useAdd();
  const { start } = useReadings();
  const { files } = useLimits();
  const [sending, setSending] = useState<Media["kind"] | "images" | null>(null);
  const read = (media: Media[]) => {
    if (!media.length) return;
    start(media, "");
    setSending(media.length > 1 ? "images" : media[0].kind);
  };
  // Long enough to be read. It is sent meanwhile, also when this is closed
  const leave = useRef(() => {});
  leave.current = () => {
    onDone?.();
    router.navigate("/capture");
  };
  useEffect(() => {
    if (!sending) return;
    const timer = setTimeout(() => leave.current(), SENDING_MS);
    return () => clearTimeout(timer);
  }, [sending]);
  const { pick, record, stop, cancel, isRecording, preparing, time } =
    useMediaInput({
      room: files,
      onAdd: read,
      onProblem: toast.show,
    });
  const kind = sending ?? preparing;
  if (kind) {
    return (
      <Appear>
        <View
          accessibilityLiveRegion="polite"
          style={{ alignItems: "center", gap: 14, paddingVertical: 16 }}
        >
          <View
            style={{
              width: 60,
              height: 60,
              borderRadius: 30,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: theme.accentSoft,
            }}
          >
            <Icon
              name={kind === "audio" ? "mic" : "image"}
              size={26}
              color={theme.accent}
            />
          </View>
          <Text kind="heading">{t(`add.sending.${kind}`)}</Text>
          <View style={{ width: 200, maxWidth: "100%" }}>
            <Going color={theme.accent} track={theme.edge} />
          </View>
        </View>
      </Appear>
    );
  }
  if (isRecording) {
    return (
      <View style={{ gap: 14, alignItems: "center", paddingVertical: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Pulse />
          <Text kind="figure" style={{ fontSize: 26, lineHeight: 32 }}>
            {time}
          </Text>
        </View>
        <Text tone="muted" style={{ textAlign: "center" }}>
          {t("add.speak")}
        </Text>
        <View style={{ flexDirection: "row", gap: 10, alignSelf: "stretch" }}>
          <Button roomy label={t("common.cancel")} onPress={cancel} />
          <View style={{ flex: 1 }}>
            <Button
              kind="main"
              roomy
              icon="check"
              label={t("add.ready")}
              onPress={stop}
            />
          </View>
        </View>
      </View>
    );
  }
  // On a computer, the camera would only open the files
  const camera = Platform.OS === "web" && wide ? "library" : "camera";
  return (
    <View style={{ gap: 10 }}>
      {(full || !canRead) && (
        <Tiles>
          <Tile
            main={!canRead}
            icon="edit-3"
            label={t("services.add")}
            onPress={() => {
              onDone?.();
              router.navigate("/services/new");
            }}
          />
          <Tile
            main={!canRead}
            icon="shopping-bag"
            label={t("expense.add")}
            onPress={() => openExpense(null)}
          />
        </Tiles>
      )}
      {canRead && (
        <>
          <Label
            kind="strong"
            tip={{ title: t("add.ai"), text: t("add.aiText") }}
          >
            {t("add.ai")}
          </Label>
          <Tiles>
            <Tile
              main
              icon="camera"
              label={t("add.photo")}
              onPress={() => pick(camera)}
            />
            <Tile main icon="mic" label={t("add.talk")} onPress={record} />
          </Tiles>
          {full && (
            <View style={{ flexDirection: "row", gap: 10 }}>
              {camera === "camera" && (
                <View style={{ flex: 1 }}>
                  <Button
                    icon="image"
                    label={t("add.gallery")}
                    onPress={() => pick("library")}
                  />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Button
                  icon="type"
                  label={t("add.paste")}
                  onPress={() => {
                    onDone?.();
                    router.navigate("/capture?write=yes" as "/");
                  }}
                />
              </View>
            </View>
          )}
        </>
      )}
    </View>
  );
}

const Tiles = ({ children }: { children: ReactNode }) => (
  <View style={{ flexDirection: "row", gap: 10 }}>{children}</View>
);

function Tile({
  icon,
  label,
  main,
  onPress,
}: {
  icon: IconName;
  label: string;
  main?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const color = main ? theme.onFill : theme.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 84,
        padding: 10,
        gap: 6,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: RADIUS.panel,
        borderWidth: main ? 0 : 1,
        borderColor: theme.line,
        backgroundColor: main ? theme.fill : theme.surface,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Icon name={icon} size={24} color={color} />
      <Text kind="strong" style={{ color, textAlign: "center" }}>
        {label}
      </Text>
    </Pressable>
  );
}
