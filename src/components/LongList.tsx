import {
  type ComponentRef,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { View, useWindowDimensions } from "react-native";
import {
  canLookAhead,
  useIsAhead,
  useIsAround,
  useScroll,
} from "@/lib/in-view";
import type { Place } from "@/lib/kept-list";
import { PART, drawnAt, partsOf } from "@/lib/parts";
import { SkeletonList } from "./Marks";
import { Button, Notice, Row } from "./ui";

interface Pages {
  hasNextPage: boolean;
  isFetching: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  isPlaceholderData: boolean;
  error: Error | null;
  fetchNextPage: () => unknown;
}

/**
 * Any number of items: only the ones close to the screen are drawn, and the next ones are
 * asked for long before the end.
 */
export function LongList<T extends { id: string }>({
  items,
  pages,
  place,
  gap = 8,
  children,
}: {
  items: T[];
  /** Without it, all of them are already here */
  pages?: Pages;
  place: Place;
  gap?: number;
  /** One item, with the ones around it, such as to begin another day */
  children: (item: T, before?: T, after?: T) => ReactNode;
}) {
  const whole = useRef<ComponentRef<typeof View>>(null);
  const screen = useWindowDimensions().height;
  const parts = partsOf(items);
  const [opened] = useState(() =>
    place.heights.length <= parts.length
      ? { y: place.y, drawn: drawnAt(place.y, place.heights, screen) }
      : { y: 0, drawn: [] }
  );
  useScroll(whole, opened.y, (y) => {
    place.y = y;
  });
  return (
    <View ref={whole} style={{ gap }}>
      {parts.map((part, at) => (
        <Part
          key={at}
          gap={gap}
          place={place}
          at={at}
          first={opened.drawn[at] ?? at === 0}
          // Until it is drawn, as if its items were like the first ones
          guess={((place.heights[0] ?? 0) / parts[0].length) * part.length}
        >
          {() =>
            part.map((item, index) => (
              <View key={item.id}>
                {children(
                  item,
                  items[at * PART + index - 1],
                  items[at * PART + index + 1]
                )}
              </View>
            ))
          }
        </Part>
      ))}
      {pages && <More pages={pages} count={items.length} />}
    </View>
  );
}

/** It keeps its height while it is out of sight, so that nothing moves. */
function Part({
  at,
  gap,
  place,
  first,
  guess,
  children,
}: {
  at: number;
  gap: number;
  place: Place;
  first: boolean;
  guess: number;
  children: () => ReactNode;
}) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const isDrawn = useIsAround(ref, first);
  return (
    <View
      ref={ref}
      onLayout={({ nativeEvent }) => {
        place.heights[at] = nativeEvent.layout.height;
      }}
      style={isDrawn ? { gap } : { height: place.heights[at] ?? guess }}
    >
      {isDrawn && children()}
    </View>
  );
}

/** At the end of a list: asks for more by itself, before anyone gets here. */
export function More({
  pages,
  count,
  height,
}: {
  pages: Pages;
  count: number;
  height?: number;
}) {
  const { t } = useTranslation();
  if (!pages.hasNextPage) return null;
  if (pages.isFetchNextPageError && !pages.isFetching) {
    return (
      <View style={{ gap: 10 }}>
        <Notice>{pages.error?.message}</Notice>
        <Row>
          <Button
            icon="refresh-cw"
            label={t("common.tryAgain")}
            onPress={() => pages.fetchNextPage()}
          />
        </Row>
      </View>
    );
  }
  if (!canLookAhead) {
    return (
      <Button
        label={t("common.showMore")}
        busy={pages.isFetchingNextPage}
        onPress={() => pages.fetchNextPage()}
      />
    );
  }
  // Each time from the beginning, as the end isn't in the same place anymore
  return <Ahead key={count} pages={pages} height={height} />;
}

function Ahead({ pages, height }: { pages: Pages; height?: number }) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const isAhead = useIsAhead(ref);
  const { isFetching, isPlaceholderData, fetchNextPage } = pages;
  // While something else is asked, it waits: asking for more would stop it
  const isTime = isAhead && !isFetching && !isPlaceholderData;
  useEffect(() => {
    if (isTime) fetchNextPage();
  }, [isTime, fetchNextPage]);
  return (
    <View ref={ref}>
      <SkeletonList rows={3} height={height} />
    </View>
  );
}
