import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { RADIUS, useIsWide, useTheme } from "@/lib/theme";
import { Skeleton } from "./Marks";
import { Panel } from "./ui";

/** How tall the bars of the months can be */
export const CHART = 150;

type Width = number | `${number}%`;

/** In the place of one line of text, with all of its height, so that nothing moves after */
function Line({
  height,
  bar,
  width,
}: {
  height: number;
  bar: number;
  width: Width;
}) {
  return (
    <View style={{ height, justifyContent: "center" }}>
      <Skeleton height={bar} width={width} />
    </View>
  );
}

/** The home page that is coming: the same boxes, with a light where there will be text. */
export function HomeSkeleton() {
  const { t } = useTranslation();
  const wide = useIsWide();
  return (
    <View accessibilityLabel={t("common.loading")} style={{ gap: 14 }}>
      <Balance />
      <View style={{ flexDirection: wide ? "row" : "column", gap: 10 }}>
        <Waiting width={64} />
        <Waiting width={88} />
        <Waiting width={76} />
      </View>
      <View style={{ flexDirection: wide ? "row" : "column", gap: 14 }}>
        <Months />
        <View style={{ flex: wide ? 1 : undefined }}>
          <Slices />
        </View>
      </View>
    </View>
  );
}

function Balance() {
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
        <Line height={21} bar={12} width={110} />
        <Line
          height={wide ? 52 : 44}
          bar={wide ? 34 : 30}
          width={wide ? 260 : 210}
        />
        <Line height={17} bar={11} width={150} />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 28 }}>
        {side(58, 92)}
        {side(52, 84)}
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

/** Not all of them alike, as months never are */
const BARS = [
  [0.45, 0.3],
  [0.6, 0.38],
  [0.4, 0.46],
  [0.72, 0.42],
  [0.58, 0.34],
  [0.85, 0.5],
];

function Months() {
  const wide = useIsWide();
  return (
    <Panel style={{ flex: wide ? 1.3 : undefined, gap: 16 }}>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <Line height={24} bar={16} width={130} />
        <View style={{ flexDirection: "row", gap: 14 }}>
          <Line height={17} bar={11} width={62} />
          <Line height={17} bar={11} width={54} />
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {BARS.map((pair, index) => (
          <View key={index} style={{ flex: 1, alignItems: "center", gap: 6 }}>
            <Line height={18} bar={10} width={30} />
            <View
              style={{
                height: CHART,
                flexDirection: "row",
                alignItems: "flex-end",
                gap: 3,
              }}
            >
              {pair.map((share) => (
                <Skeleton key={share} height={share * CHART} width={15} />
              ))}
            </View>
            <Line height={17} bar={10} width={24} />
          </View>
        ))}
      </View>
    </Panel>
  );
}

function Slices() {
  return (
    <Panel>
      <Line height={24} bar={16} width={140} />
      {([72, 54, 38, 26] as const).map((share, index) => (
        <View key={share} style={{ gap: 4 }}>
          <View
            style={{ flexDirection: "row", justifyContent: "space-between" }}
          >
            <Line height={22} bar={12} width={[104, 82, 118, 70][index]} />
            <Line height={22} bar={14} width={72} />
          </View>
          <Skeleton height={5} width={`${share}%`} />
        </View>
      ))}
    </Panel>
  );
}
