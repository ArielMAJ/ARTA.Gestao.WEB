import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { useIsWide } from "@/lib/theme";
import { useLeastHeight } from "./MonthsChart";
import { Panel } from "./ui";

/**
 * The chart, and the lists beside it. On a computer they use what is left of the window,
 * whatever each month has: the page doesn't change size, and only lists that don't fit
 * scroll, inside of their place.
 */
export function HomeColumns({
  chart,
  children,
}: {
  chart: ReactNode;
  children: ReactNode;
}) {
  const wide = useIsWide();
  const least = useLeastHeight();
  if (!wide) {
    return (
      <View testID="home-columns" style={{ gap: 14 }}>
        {chart}
        {children}
      </View>
    );
  }
  return (
    <View
      testID="home-columns"
      style={{
        flexGrow: 1,
        flexShrink: 0,
        flexBasis: least,
        flexDirection: "row",
        gap: 14,
      }}
    >
      {chart}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, gap: 14 }}
      >
        {children}
      </ScrollView>
    </View>
  );
}

/**
 * One of the lists. On a computer its rows are close together when there is little room,
 * and further apart, up to where they are comfortable, when there is more.
 */
export function HomeList({
  title,
  rows,
}: {
  title: ReactNode;
  /** Or what it says without any */
  rows: ReactNode[];
}) {
  const wide = useIsWide();
  return (
    // What is left is shared by the rows, and not by the lists
    <Panel style={wide && { flexGrow: rows.length, gap: 5 }}>
      {title}
      {rows.map((row, index) => (
        <View
          key={index}
          style={
            wide && { flexGrow: 1, maxHeight: 40, justifyContent: "center" }
          }
        >
          {row}
        </View>
      ))}
    </Panel>
  );
}
