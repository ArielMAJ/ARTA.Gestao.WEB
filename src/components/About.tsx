import { router } from "expo-router";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Pressable, View } from "react-native";
import { APP_NAME, AUTHOR, MAKER } from "@/lib/about";
import { useHasSupport } from "@/lib/support";
import { RADIUS, useTheme } from "@/lib/theme";
import { Actions } from "./Actions";
import { SupportNews } from "./SupportNews";
import { Button, Icon, type IconName, Row, Sheet, Text } from "./ui";

/** Small, under the settings of language and mode, before and after logging in. */
export function AboutLink({
  color,
  onSide,
  hasCompany,
}: {
  color?: string;
  onSide?: boolean;
  /** Inside of a company, where the support can be */
  hasCompany?: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          alignSelf: "center",
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          minHeight: 32,
          paddingHorizontal: 4,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Text kind="small" tone="muted" style={color ? { color } : undefined}>
          {t("about.link", { maker: MAKER })}
        </Text>
        {hasCompany && <SupportNews onSide={onSide} />}
      </Pressable>
      <Sheet open={open} title={APP_NAME} onClose={() => setOpen(false)}>
        <About
          contact={
            hasCompany ? (
              <SupportPart onLeave={() => setOpen(false)} other={<Contact />} />
            ) : (
              <Contact />
            )
          }
        />
      </Sheet>
    </>
  );
}

const REASONS: [IconName, "ai" | "price" | "money" | "fit"][] = [
  ["zap", "ai"],
  ["check-circle", "price"],
  ["trending-up", "money"],
  ["sliders", "fit"],
];

const Part = ({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children?: ReactNode;
}) => (
  <View
    style={{
      gap: 10,
      padding: 14,
      borderRadius: RADIUS.panel,
      backgroundColor: useTheme().sunken,
    }}
  >
    <Text kind="heading">{title}</Text>
    <Text selectable>{text}</Text>
    {children}
  </View>
);

function Contact() {
  const { t } = useTranslation();
  return (
    <Part
      title={t("about.contact")}
      text={t("about.contactText", { email: AUTHOR.email })}
    />
  );
}

/** The way to the support. Without it, there is the email */
function SupportPart({
  onLeave,
  other,
}: {
  onLeave: () => void;
  other: ReactNode;
}) {
  const { t } = useTranslation();
  if (!useHasSupport()) return other;
  return (
    <Part title={t("nav.support")} text={t("support.about")}>
      <Row>
        <Button
          icon="life-buoy"
          label={t("support.see")}
          onPress={() => {
            onLeave();
            router.navigate("/support" as "/");
          }}
        />
        <SupportNews />
      </Row>
    </Part>
  );
}

function About({ contact }: { contact: ReactNode }) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 6 }}>
        <Text kind="title">{t("about.headline")}</Text>
        <Text tone="muted">{t("about.what")}</Text>
      </View>
      {REASONS.map(([icon, reason]) => (
        <View key={reason} style={{ flexDirection: "row", gap: 12 }}>
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: RADIUS.control,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: theme.accentSoft,
            }}
          >
            <Icon name={icon} size={20} color={theme.accent} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text kind="strong">{t(`about.${reason}Title`)}</Text>
            <Text tone="muted">{t(`about.${reason}`)}</Text>
          </View>
        </View>
      ))}
      {contact}
      <View style={{ gap: 8 }}>
        <Text kind="small" tone="muted">
          {t("about.whoText", { maker: MAKER, author: AUTHOR.name })}
        </Text>
        <Actions
          start
          others={[
            {
              icon: "user",
              label: t("about.portfolio"),
              onPress: () => Linking.openURL(AUTHOR.portfolio),
            },
            {
              icon: "code",
              label: t("about.code"),
              onPress: () => Linking.openURL(AUTHOR.code),
            },
          ]}
        />
      </View>
    </View>
  );
}
