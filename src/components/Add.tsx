import { router } from "expo-router";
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
import { useRights } from "@/lib/company";
import { useFeature, useLimits } from "@/lib/me";
import type { Media } from "@/lib/media";
import { useReadings } from "@/lib/readings";
import { RADIUS, useIsWide, useTheme } from "@/lib/theme";
import { toast } from "@/lib/toasts";
import type { Expense } from "@/lib/types";
import { ExpenseSheet } from "./ExpenseForm";
import { Pulse, useMediaInput } from "./MediaButtons";
import { Appear, Going, Leaving } from "./motion";
import { Label, Button, Icon, type IconName, Sheet, Text } from "./ui";

const SENDING_MS = 1000;

interface Add {
  /** Everything that can be written down */
  openMenu: () => void;
  /** Null for a new one */
  openExpense: (expense: Expense | null) => void;
}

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
  const add = useMemo(
    () => ({
      openMenu: () => setMenu(true),
      openExpense: (one: Expense | null) => {
        setMenu(false);
        setExpense(one ?? "new");
      },
    }),
    []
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
    </AddContext.Provider>
  );
}

function AddMenu({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { isAdmin, changesAll } = useRights();
  const go = (path: string) => {
    onClose();
    router.navigate(path as "/");
  };
  const others: [boolean, IconName, string, string][] = [
    [changesAll, "briefcase", t("partners.add"), "/partners/new"],
    [isAdmin, "clipboard", t("forms.add"), "/settings/forms/new"],
    [changesAll, "user-plus", t("team.inviteSomeone"), "/team?invite=yes"],
  ];
  return (
    <Sheet open title={t("add.title")} onClose={onClose}>
      {/* What is used the most is the lowest, by the thumb */}
      <View>
        {others
          .filter(([can]) => can)
          .map(([, icon, label, path]) => (
            <Pressable
              key={path}
              accessibilityRole="button"
              accessibilityLabel={label}
              onPress={() => go(path)}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                minHeight: 48,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Icon name={icon} size={18} color={theme.accent} />
              <Text style={{ flex: 1 }}>{label}</Text>
              <Icon name="chevron-right" color={theme.muted} />
            </Pressable>
          ))}
      </View>
      <QuickAdd onDone={onClose} full />
    </Sheet>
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
