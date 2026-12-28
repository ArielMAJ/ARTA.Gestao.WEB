import { router } from "expo-router";
import { type ReactNode, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View, useWindowDimensions } from "react-native";
import { whenOf } from "@/lib/area-facts";
import { useRights, useWords } from "@/lib/company";
import { availableOf, hasBars, percentUsed } from "@/lib/credits";
import { useFeature } from "@/lib/me";
import {
  LAST_ACTIONS,
  useCategories,
  useCreditUsage,
  useCredits,
  useForms,
  useLastActions,
  usePartners,
  usePlan,
  useSettings,
  useTeam,
} from "@/lib/data";
import { dateAndTime, thisMonth } from "@/lib/dates";
import { number } from "@/lib/money";
import { type Area, hrefOf } from "@/lib/places";
import { planName } from "@/lib/plan-names";
import { useRoom, useTheme } from "@/lib/theme";
import { describedBy } from "./CompanyAreas";
import { Line, aligned } from "./Marks";
import { LimitBars } from "./PlanLimits";
import { softPress } from "./motion";
import { AREA_ICONS, useAreas } from "./Places";
import { Avatar, Button, Icon, type IconName, Panel, Row, Text } from "./ui";

const GAP = 14;
/** Under this height, what has only one line shares it with another one */
const TALL = 950;

/** On a computer: what the company has now, and what is done the most, in one look. */
export function CompanyPanel() {
  const areas = useAreas().flatMap(({ areas }) => areas);
  const has = (area: Area) => areas.includes(area);
  const isRoomy = useRoom() >= 860;
  const { height } = useWindowDimensions();
  const isShort = isRoomy && height < TALL;
  const follow = (
    isShort
      ? [
          <View key="lines" style={{ flexDirection: "row", gap: GAP }}>
            {has("plan") && (
              <View style={{ flex: 1 }}>
                <PlanPanel isLine />
              </View>
            )}
            {has("deleted") && (
              <View style={{ flex: 1 }}>
                <DeletedPanel isLine />
              </View>
            )}
          </View>,
          has("usage") && <UsagePanel key="usage" />,
          has("history") && <LastPanel key="history" fits />,
        ]
      : [
          has("plan") && <PlanPanel key="plan" />,
          has("usage") && <UsagePanel key="usage" />,
          has("history") && <LastPanel key="history" fits={isRoomy} />,
          has("deleted") && <DeletedPanel key="deleted" />,
        ]
  ).filter(Boolean);
  return (
    <>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
        <PartnersTile />
        {has("forms") && <FormsTile />}
        {has("categories") && <CategoriesTile />}
        {has("vocabulary") && <GlossaryTile />}
      </View>
      <View
        style={{
          // What is left of the window, as in the first page
          flexGrow: isRoomy ? 1 : undefined,
          flexDirection: isRoomy ? "row" : "column",
          alignItems: "stretch",
          gap: GAP,
        }}
      >
        {has("team") && <TeamPanel />}
        {follow.length > 0 && (
          <View style={{ flex: isRoomy ? 1 : undefined, gap: GAP }}>
            {follow}
          </View>
        )}
      </View>
    </>
  );
}

/** How many there are, a few words about them, and another one in one press. */
function Tile({
  area,
  count,
  note,
  isMissing,
  isLoading,
  add,
}: {
  area: Area;
  count?: number;
  note?: string;
  isMissing?: boolean;
  isLoading: boolean;
  add?: { icon: IconName; label: string; href: string };
}) {
  const { t } = useTranslation();
  const words = useWords();
  const theme = useTheme();
  const about = useId();
  const isRoomy = useRoom() >= 860;
  return (
    <Panel
      style={{
        flexGrow: 1,
        flexShrink: 1,
        // Four in a line, or two
        flexBasis: isRoomy ? 160 : "40%",
        maxWidth: 420,
        gap: 12,
      }}
    >
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={t(`settings.areas.${area}`, words)}
        {...describedBy(isLoading ? undefined : `${about}n ${about}`)}
        onPress={() => router.navigate(hrefOf(area) as "/")}
        style={(state) => [
          {
            flexGrow: 1,
            gap: 4,
            opacity:
              state.pressed || (state as { hovered?: boolean }).hovered
                ? 0.75
                : 1,
          },
          softPress,
        ]}
      >
        <Row style={{ justifyContent: "space-between", minHeight: 36 }}>
          <Icon name={AREA_ICONS[area]} size={20} color={theme.accent} />
          {isLoading ? (
            <Line height={36} bar={24} width={34} />
          ) : (
            count !== undefined && (
              <Text
                nativeID={`${about}n`}
                kind="figure"
                style={[{ fontSize: 30, lineHeight: 36 }, aligned]}
              >
                {number(count)}
              </Text>
            )
          )}
        </Row>
        <Text kind="strong">{t(`settings.areas.${area}`, words)}</Text>
        {isLoading ? (
          <Line height={18} bar={12} width="70%" />
        ) : (
          <Text
            nativeID={about}
            kind="small"
            tone={isMissing ? "late" : "muted"}
            numberOfLines={2}
          >
            {note}
          </Text>
        )}
      </Pressable>
      {add && (
        <Button
          icon={add.icon}
          label={add.label}
          onPress={() => router.navigate(add.href as "/")}
        />
      )}
    </Panel>
  );
}

const stillComing = (query: { data: unknown; error: unknown }) =>
  query.data === undefined && !query.error;

function PartnersTile() {
  const { t } = useTranslation();
  const { changesAll } = useRights();
  const query = usePartners();
  const active = query.data?.filter((one) => !one.archived_at);
  const agreed = active?.filter(({ rates }) =>
    Object.values(rates).some((prices) => Object.keys(prices).length)
  );
  return (
    <Tile
      area="partners"
      isLoading={stillComing(query)}
      count={active?.length}
      note={agreed && t("settings.facts.rates", { count: agreed.length })}
      add={
        changesAll
          ? { icon: "plus", label: t("partners.add"), href: "/partners/new" }
          : undefined
      }
    />
  );
}

function FormsTile() {
  const { t } = useTranslation();
  const { isAdmin } = useRights();
  const query = useForms();
  const active = query.data?.filter((one) => !one.archived);
  return (
    <Tile
      area="forms"
      isLoading={stillComing(query)}
      count={active?.length}
      note={active?.map(({ name }) => name).join(", ")}
      add={
        isAdmin
          ? { icon: "plus", label: t("forms.add"), href: "/settings/forms/new" }
          : undefined
      }
    />
  );
}

function CategoriesTile() {
  const { t } = useTranslation();
  const { isAdmin } = useRights();
  const query = useCategories();
  const active = query.data?.filter((one) => !one.archived);
  return (
    <Tile
      area="categories"
      isLoading={stillComing(query)}
      count={active?.length}
      note={active?.map(({ label }) => label).join(", ")}
      add={
        isAdmin
          ? {
              icon: "plus",
              label: t("settings.newCategory"),
              href: hrefOf("categories"),
            }
          : undefined
      }
    />
  );
}

function GlossaryTile() {
  const { t } = useTranslation();
  const { isAdmin, seesSettings } = useRights();
  const query = useSettings(seesSettings);
  const text = query.data?.vocabulary.trim();
  return (
    <Tile
      area="vocabulary"
      isLoading={stillComing(query)}
      // What was written says more than that there is something
      note={text || (query.data && t("settings.facts.empty"))}
      isMissing={!text}
      add={
        isAdmin
          ? {
              icon: "edit-2",
              label: t("settings.facts.terms"),
              href: hrefOf("vocabulary"),
            }
          : undefined
      }
    />
  );
}

/** The whole line of the title opens its page. */
function Part({
  area,
  action,
  children,
  grows,
}: {
  area: Area;
  /** None when there is only room for the arrow */
  action?: string;
  children?: ReactNode;
  grows?: boolean;
}) {
  const { t } = useTranslation();
  const words = useWords();
  const theme = useTheme();
  return (
    <Panel style={grows && { flex: 1 }}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={t(`settings.areas.${area}`, words)}
        onPress={() => router.navigate(hrefOf(area) as "/")}
        style={(state) => [
          {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            minHeight: 28,
            opacity:
              state.pressed || (state as { hovered?: boolean }).hovered
                ? 0.75
                : 1,
          },
          softPress,
        ]}
      >
        <Text kind="heading">{t(`settings.areas.${area}`, words)}</Text>
        <Row gap={2}>
          {!!action && (
            <Text kind="strong" tone="accent">
              {action}
            </Text>
          )}
          <Icon name="chevron-right" size={17} color={theme.accent} />
        </Row>
      </Pressable>
      {children}
    </Panel>
  );
}

const SHOWN = 5;
const PERSON = 48;

function TeamPanel() {
  const { t } = useTranslation();
  const { changesAll } = useRights();
  const isRoomy = useRoom() >= 860;
  const team = useTeam();
  const invited = team.data?.invitations.length ?? 0;
  const others = (team.data?.people.length ?? 0) - SHOWN;
  const isAlone = team.data?.people.length === 1 && !invited && changesAll;
  return (
    <Part area="team" action={t("settings.facts.manage")} grows={isRoomy}>
      <Loaded query={team} placeholder={<Lines rows={3} height={PERSON} />}>
        {({ people }) => (
          <View>
            {people.slice(0, SHOWN).map(({ id, name, role }) => (
              <Row key={id} gap={12} style={{ minHeight: PERSON }}>
                <Avatar name={name} />
                <Text kind="strong" numberOfLines={1} style={{ flex: 1 }}>
                  {name}
                </Text>
                <Text kind="small" tone="muted">
                  {t(`roles.${role}`)}
                </Text>
              </Row>
            ))}
            {others > 0 && (
              <Text tone="muted" style={{ paddingTop: 6 }}>
                {t("settings.facts.more", { count: others })}
              </Text>
            )}
          </View>
        )}
      </Loaded>
      {isAlone && (
        <Text
          tone="muted"
          style={{ marginVertical: "auto", textAlign: "center" }}
        >
          {t("settings.facts.alone")}
        </Text>
      )}
      {(changesAll || invited > 0) && (
        <Row style={{ marginTop: "auto", justifyContent: "space-between" }}>
          <Text kind="small" tone="late" style={{ flex: 1 }}>
            {invited > 0 && t("settings.facts.invites", { count: invited })}
          </Text>
          {changesAll && (
            <Button
              kind="main"
              icon="user-plus"
              label={t("team.invite")}
              onPress={() => router.navigate("/team?invite=yes" as "/")}
            />
          )}
        </Row>
      )}
    </Part>
  );
}

/** Beside the name of two parts in the same line */
const WORDS_FIT = 1080;

/** Which one it is. The money is only in its page */
function PlanPanel({ isLine }: { isLine?: boolean }) {
  const { t } = useTranslation();
  const plan = usePlan();
  const hasRoom = useRoom() >= WORDS_FIT;
  if (isLine) {
    const isLate = plan.data?.status === "late";
    return (
      <Part
        area="plan"
        action={hasRoom && plan.data ? planName(plan.data.plan) : undefined}
      >
        {isLate && (
          <Text kind="small" tone="late">
            {t("plans.status.late")}
          </Text>
        )}
      </Part>
    );
  }
  return (
    <Part area="plan" action={t("settings.facts.details")}>
      <Loaded query={plan} placeholder={<Lines rows={1} height={24} />}>
        {({ plan: { id, name }, status }) => (
          <Row style={{ justifyContent: "space-between" }}>
            <Text kind="strong">{planName({ id, name })}</Text>
            {status === "late" && (
              <Text kind="small" tone="late" style={{ flexShrink: 1 }}>
                {t("plans.status.late")}
              </Text>
            )}
          </Row>
        )}
      </Loaded>
    </Part>
  );
}

function DeletedPanel({ isLine }: { isLine?: boolean }) {
  const { t } = useTranslation();
  const hasRoom = useRoom() >= WORDS_FIT;
  if (isLine) {
    return (
      <Part
        area="deleted"
        action={hasRoom ? t("settings.facts.all") : undefined}
      />
    );
  }
  return (
    <Part area="deleted" action={t("settings.facts.all")}>
      <Text kind="small" tone="muted">
        {t("deleted.text")}
      </Text>
    </Part>
  );
}

function UsagePanel() {
  const { t } = useTranslation();
  const theme = useTheme();
  const usage = useCreditUsage(thisMonth());
  const credits = useCredits().data;
  const currency = credits?.currency;
  const hasFree = !!credits && !credits.unlimited && credits.allowance > 0;
  const free = hasFree ? credits.allowance - credits.allowance_left : 0;
  const hasPlans = useFeature("plans");
  if (hasPlans && credits && hasBars(credits)) {
    return (
      <Part area="usage" action={t("settings.facts.details")}>
        <LimitBars credits={credits} />
      </Part>
    );
  }
  return (
    <Part area="usage" action={t("settings.facts.details")}>
      <Loaded query={usage} placeholder={<Lines rows={2} height={38} />}>
        {(data) => (
          <View style={{ gap: 10 }}>
            <Row
              wrap
              style={{
                justifyContent: "space-between",
                alignItems: "baseline",
              }}
            >
              <Row style={{ alignItems: "baseline" }}>
                <Text
                  kind="figure"
                  style={[{ fontSize: 32, lineHeight: 38 }, aligned]}
                >
                  {number(currency ? data.uses : data.credits)}
                </Text>
                <Text tone="muted">
                  {currency
                    ? t("usage.inMonth", { count: data.uses })
                    : t("settings.facts.used")}
                </Text>
              </Row>
              {credits && (credits.unlimited || hasFree || !currency) && (
                <Text>
                  {credits.unlimited
                    ? t("credits.unlimited")
                    : currency
                      ? t("limits.used", {
                          share: percentUsed(
                            credits.allowance_left,
                            credits.allowance
                          ),
                        })
                      : t("credits.left", { count: availableOf(credits) })}
                </Text>
              )}
            </Row>
            {hasFree && (
              <>
                <View
                  aria-hidden
                  style={{
                    height: 8,
                    borderRadius: 4,
                    overflow: "hidden",
                    backgroundColor: theme.accentSoft,
                  }}
                >
                  <View
                    style={{
                      width: `${Math.min(100, (free / credits.allowance) * 100)}%`,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: theme.accent,
                    }}
                  />
                </View>
                <Text kind="small" tone="muted">
                  {[
                    !currency &&
                      t("settings.facts.free", {
                        used: number(free),
                        all: number(credits.allowance),
                      }),
                    t("settings.facts.renews", {
                      when: dateAndTime(credits.allowance_resets_at),
                    }),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
              </>
            )}
          </View>
        )}
      </Loaded>
    </Part>
  );
}

const ACTION = 34;
const FEW_ACTIONS = 3;

/** The last things that someone did. With `fits` it shows the ones that there is room for,
 * a little apart when there is almost room for another one. */
function LastPanel({ fits }: { fits: boolean }) {
  const { t } = useTranslation();
  const last = useLastActions(true);
  const [room, setRoom] = useState(0);
  const rows = fits
    ? Math.min(LAST_ACTIONS, Math.max(1, Math.floor(room / ACTION)))
    : FEW_ACTIONS;
  const list = (
    <Loaded query={last} placeholder={<Lines rows={rows} height={ACTION} />}>
      {({ items }) =>
        items.length ? (
          <View style={fits && { flex: 1 }}>
            {items.slice(0, rows).map((one) => (
              <Row
                key={one.id}
                gap={12}
                style={[
                  { minHeight: ACTION },
                  fits && { flexGrow: 1, maxHeight: ACTION + 12 },
                ]}
              >
                <Text numberOfLines={1} style={{ flex: 1 }}>
                  <Text kind="strong">{one.person_name}</Text>{" "}
                  {t(
                    `history.did.${one.module}.${one.action}` as "history.did.services.created",
                    { defaultValue: t(`history.actions.${one.action}`) }
                  )}
                </Text>
                <Text kind="small" tone="muted" style={aligned}>
                  {whenOf(one.created_at)}
                </Text>
              </Row>
            ))}
          </View>
        ) : (
          <Text tone="muted">{t("settings.facts.none")}</Text>
        )
      }
    </Loaded>
  );
  return (
    <Part area="history" action={t("settings.facts.all")} grows>
      {fits ? (
        <View
          onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.height)}
          style={{ flexGrow: 1, minHeight: ACTION }}
        >
          {/* It takes the room that there is, and never asks for more */}
          <View style={{ position: "absolute", inset: 0 }}>
            {room > 0 && list}
          </View>
        </View>
      ) : (
        list
      )}
    </Part>
  );
}

/** One that didn't come says it in its own place, and the others are still there. */
function Loaded<T>({
  query,
  placeholder,
  children,
}: {
  query: { data: T | undefined; error: Error | null; refetch: () => unknown };
  placeholder: ReactNode;
  children: (data: T) => ReactNode;
}) {
  const { t } = useTranslation();
  if (query.data !== undefined) return children(query.data);
  if (!query.error) return placeholder;
  return (
    <Row wrap style={{ justifyContent: "space-between" }}>
      <Text tone="muted" style={{ flex: 1, minWidth: 180 }}>
        {query.error.message}
      </Text>
      <Button
        icon="refresh-cw"
        label={t("common.tryAgain")}
        onPress={() => query.refetch()}
      />
    </Row>
  );
}

/** In the place of short lines, with their height */
function Lines({ rows, height }: { rows: number; height: number }) {
  const { t } = useTranslation();
  return (
    <View accessibilityLabel={t("common.loading")}>
      {Array.from({ length: rows }, (_, index) => (
        <Line
          key={index}
          height={height}
          bar={14}
          width={`${[78, 62, 70][index % 3]}%`}
        />
      ))}
    </View>
  );
}
