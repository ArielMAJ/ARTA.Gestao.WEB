import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useRights } from "@/lib/company";
import type { HomeShape } from "@/lib/home-shape";
import { RADIUS, useIsWide, useTheme } from "@/lib/theme";
import { HomeColumns, HomeList } from "./HomeColumns";
import { Line, Skeleton } from "./Marks";
import { MonthsSkeleton } from "./MonthsChart";
import { Panel } from "./ui";

/** The home page that is coming: the same boxes, with a light where there will be text. */
export function HomeSkeleton({ shape }: { shape?: HomeShape }) {
  const { t } = useTranslation();
  const wide = useIsWide();
  if (!shape) return null;
  return (
    <View
      accessibilityLabel={t("common.loading")}
      style={[{ gap: 14 }, wide && !shape.empty && { flexGrow: 1 }]}
    >
      <Balance before={shape.before} />
      {shape.waiting > 0 && (
        <View style={{ flexDirection: wide ? "row" : "column", gap: 10 }}>
          {[64, 88, 76].slice(0, shape.waiting).map((width) => (
            <Waiting key={width} width={width} />
          ))}
        </View>
      )}
      {shape.empty ? (
        <FirstSteps />
      ) : (
        <HomeColumns chart={<MonthsSkeleton />}>
          <Slices rows={shape.partners} title={164} />
          <Slices rows={shape.categories} title={176} />
        </HomeColumns>
      )}
    </View>
  );
}

function Balance({ before }: { before: boolean }) {
  const wide = useIsWide();
  const side = (label: number, value: number) => (
    <View style={{ gap: 2 }}>
      <Line height={21} bar={12} width={label} />
      <Line height={26} bar={18} width={value} />
    </View>
  );
  return (
    <Panel style={{ gap: 16 }}>
      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Line height={21} bar={12} width={110} />
          {wide && before && <Line height={21} bar={11} width={172} />}
        </View>
        <Line
          height={wide ? 52 : 44}
          bar={wide ? 34 : 30}
          width={wide ? 260 : 210}
        />
        {!wide && <Line height={17} bar={before ? 11 : 0} width={172} />}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 28 }}>
        {side(58, 108)}
        {side(60, 98)}
        {side(56, 30)}
      </View>
    </Panel>
  );
}

function Waiting({ width }: { width: number }) {
  const theme = useTheme();
  const wide = useIsWide();
  return (
    <View
      style={{
        flex: wide ? 1 : undefined,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 14,
        borderRadius: RADIUS.panel,
        borderWidth: 1,
        borderColor: theme.edge,
        backgroundColor: theme.surface,
      }}
    >
      <Skeleton height={19} width={19} />
      <View style={{ flex: 1 }}>
        <Line height={21} bar={13} width={width + 20} />
        <Line height={17} bar={11} width={width} />
      </View>
      <Skeleton height={17} width={82} />
    </View>
  );
}

/** What a new company does before its first service. */
function FirstSteps() {
  const theme = useTheme();
  const { seesAll, seesSettings, isAdmin } = useRights();
  const steps = [seesAll, seesSettings, isAdmin].filter(Boolean).length;
  if (!steps) return null;
  return (
    <Panel>
      <Line height={24} bar={16} width={150} />
      <View>
        {[112, 136, 96].slice(0, steps).map((width) => (
          <View
            key={width}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
              paddingVertical: 12,
              borderTopWidth: 1,
              borderColor: theme.edge,
            }}
          >
            <Skeleton height={20} width={20} />
            <View style={{ flex: 1 }}>
              <Line height={21} bar={13} width={width} />
              <Line height={17} bar={11} width="80%" />
            </View>
          </View>
        ))}
      </View>
    </Panel>
  );
}

function Slices({ rows, title }: { rows: number; title: number }) {
  const wide = useIsWide();
  return (
    <HomeList
      title={<Line height={24} bar={16} width={title} />}
      rows={
        rows
          ? ([96, 72, 54, 38, 26, 18] as const)
              .slice(0, rows)
              .map((share, index) => (
                <View key={share} style={{ gap: wide ? 2 : 4 }}>
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                    }}
                  >
                    <Line
                      height={22}
                      bar={12}
                      width={[118, 82, 104, 70, 96, 78][index]}
                    />
                    <Line height={22} bar={14} width={72} />
                  </View>
                  <Skeleton height={5} width={`${share}%`} />
                </View>
              ))
          : [<Line key="none" height={21} bar={12} width={170} />]
      }
    />
  );
}
