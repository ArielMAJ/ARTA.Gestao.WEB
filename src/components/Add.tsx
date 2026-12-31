import { router, usePathname } from "expo-router";
import {
  type ReactNode,
  createContext,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useHasEnded } from "@/lib/company";
import { planLimit } from "@/lib/plan-limit";
import { type Place, usePlaces } from "@/lib/place";
import { RADIUS, useTheme } from "@/lib/theme";
import type { Expense } from "@/lib/types";
import { AiButton } from "./AiButton";
import { ExpenseSheet } from "./ExpenseForm";
import { InviteSheet } from "./InviteSheet";
import { Leaving } from "./motion";
import { PlaceChatOver } from "./PlaceChat";
import { useHasAssistant } from "./Places";
import { ByHand } from "./Welcome";
import { Icon, type IconName, Sheet, Text } from "./ui";

interface Add {
  /** Everything that can be written down */
  openMenu: () => void;
  /** The page of a new one */
  openService: () => void;
  /** Null for a new one */
  openExpense: (expense: Expense | null) => void;
  /** Brings someone to the company, over any page */
  openInvite: () => void;
  /** Where the person is, if the page has something to say. If not, in its own page.
   * Over that one, a new conversation */
  openAssistant: () => void;
  /** Opens it already recording */
  talk: () => void;
  /** Opens it with the camera */
  photograph: () => void;
  /** What was asked of the assistant while it opens. Its page takes it */
  wish: Wish | null;
  takeWish: () => void;
  /** The conversation over the page */
  panel: Panel | null;
  openPanel: (place: Place, wish?: PanelWish) => void;
  closePanel: () => void;
}
interface Panel {
  place: Place;
  wish?: PanelWish;
}
/** What it begins with, instead of only opening */
export type PanelWish = "talk" | "photo";
type Wish = "new" | PanelWish;

const AddContext = createContext<Add | null>(null);

export function useAdd(): Add {
  const add = useContext(AddContext);
  if (!add) throw new Error("useAdd needs an AddProvider");
  return add;
}

/** What opens over any page, so that writing something down is never far. */
export function AddProvider({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  const [isInviting, setIsInviting] = useState(false);
  const [expense, setExpense] = useState<Expense | "new" | null>(null);
  const [wish, setWish] = useState<Wish | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const { top } = usePlaces();
  const isThere = useRef(false);
  isThere.current = usePathname() === "/assistant";
  const hasEnded = useHasEnded();
  const add = useMemo(() => {
    const beginWith = (wish: PanelWish) => () => {
      const place = top();
      if (place && !isThere.current) return setPanel({ place, wish });
      setWish(wish);
      if (!isThere.current) router.navigate("/assistant");
    };
    /** Said before someone writes what can't be saved */
    const whileOpen =
      <Args extends unknown[]>(act: (...args: Args) => void) =>
      (...args: Args) =>
        hasEnded ? planLimit.show({ ended: true }) : act(...args);
    return {
      openMenu: whileOpen(() => setMenu(true)),
      openService: whileOpen(() => router.navigate("/services/new")),
      openExpense: (one: Expense | null) => {
        if (!one && hasEnded) return planLimit.show({ ended: true });
        setMenu(false);
        setExpense(one ?? "new");
      },
      openInvite: () => setIsInviting(true),
      openAssistant: whileOpen(() => {
        const place = top();
        if (isThere.current) setWish("new");
        else if (place) setPanel({ place });
        else router.navigate("/assistant");
      }),
      talk: whileOpen(beginWith("talk")),
      photograph: whileOpen(beginWith("photo")),
      wish,
      takeWish: () => setWish(null),
      panel,
      openPanel: whileOpen((place: Place, wish?: PanelWish) =>
        setPanel({ place, wish })
      ),
      closePanel: () => setPanel(null),
    };
  }, [wish, panel, top, hasEnded]);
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
      <Leaving>
        {isInviting && <InviteSheet onClose={() => setIsInviting(false)} />}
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
      <ServiceOrExpense onDone={onClose} />
    </Sheet>
  );
}

/** Where a list is still empty. */
export function BeginHere() {
  const { t } = useTranslation();
  const { openAssistant } = useAdd();
  if (!useHasAssistant()) return <ServiceOrExpense />;
  return (
    <View style={{ gap: 6 }}>
      <AiButton wide label={t("assistant.open")} onPress={openAssistant} />
      <ByHand />
    </View>
  );
}

function ServiceOrExpense({ onDone }: { onDone?: () => void }) {
  const { t } = useTranslation();
  const { openExpense, openService } = useAdd();
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      <Tile
        icon="edit-3"
        label={t("services.add")}
        onPress={() => {
          onDone?.();
          openService();
        }}
      />
      <Tile
        icon="shopping-bag"
        label={t("expense.add")}
        onPress={() => openExpense(null)}
      />
    </View>
  );
}

function Tile({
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
        flex: 1,
        minHeight: 84,
        padding: 10,
        gap: 6,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: RADIUS.panel,
        backgroundColor: theme.fill,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Icon name={icon} size={24} color={theme.onFill} />
      <Text kind="strong" style={{ color: theme.onFill, textAlign: "center" }}>
        {label}
      </Text>
    </Pressable>
  );
}
