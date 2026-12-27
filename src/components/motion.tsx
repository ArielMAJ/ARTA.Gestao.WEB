import {
  type ComponentRef,
  Fragment,
  type ReactNode,
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  type LayoutChangeEvent,
  PanResponder,
  Platform,
  type StyleProp,
  View,
  type ViewStyle,
} from "react-native";
import {
  ROOM_PX,
  closesAt,
  isUpOrDown,
  movesSheet,
  staysTall,
} from "@/lib/drag-down";
import { dragsAnywhere } from "@/lib/drag-anywhere";

export const MOVE_MS = 320;
const FADE_MS = 110;
/** For the answer to a press, inside of what was pressed */
const ANSWER_MS = 200;
/** Starts and ends slowly, so nothing jumps */
const EASING = Easing.bezier(0.4, 0, 0.2, 1);
/** For what is already moving when it is let go, which only slows down */
const LET_GO = Easing.bezier(0, 0, 0.2, 1);

let still = false;
AccessibilityInfo.isReduceMotionEnabled().then((value) => (still = value));
AccessibilityInfo.addEventListener(
  "reduceMotionChanged",
  (value) => (still = value)
);

/** Whether the device asks for things to change without moving */
export const isStill = () => still;

export const go = (
  value: Animated.Value,
  toValue: number,
  duration: number,
  easing = EASING
) =>
  Animated.timing(value, {
    toValue,
    duration: still ? 0 : duration,
    easing,
    // Heights, positions in percentages and colours can't use it
    useNativeDriver: false,
  });

/** Again and again. Never when nothing should move: without a duration it wouldn't end */
export function repeat(...steps: Animated.CompositeAnimation[]): () => void {
  if (still) return () => {};
  const pass = Animated.loop(Animated.sequence(steps));
  pass.start();
  return () => pass.stop();
}

/** A number that goes smoothly to each new value. */
export function useSmooth(target: number, duration = MOVE_MS): Animated.Value {
  const [value] = useState(() => new Animated.Value(target));
  useEffect(() => {
    const animation = go(value, target, duration);
    animation.start();
    return () => animation.stop();
  }, [value, target, duration]);
  return value;
}

/** What just arrived comes up a little, instead of being there at once. */
export function Appear({ children }: { children: ReactNode }) {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = go(progress, 1, MOVE_MS);
    animation.start();
    return () => animation.stop();
  }, [progress]);
  return (
    <Animated.View
      style={{
        opacity: progress,
        transform: [
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [12, 0],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

/** For how long it takes is not known: a light goes from one side to the other. */
export function Going({ color, track }: { color: string; track: string }) {
  const [at] = useState(() => new Animated.Value(0));
  useEffect(() => {
    // In the middle, for when it can't move
    if (still) at.setValue(0.5);
    return repeat(go(at, 1, 1300), go(at, 0, 0));
  }, [at]);
  return (
    <View
      aria-hidden
      style={{
        height: 4,
        borderRadius: 2,
        overflow: "hidden",
        backgroundColor: track,
      }}
    >
      <Animated.View
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          width: "40%",
          borderRadius: 2,
          backgroundColor: color,
          left: at.interpolate({
            inputRange: [0, 1],
            outputRange: ["-40%", "100%"],
          }),
        }}
      />
    </View>
  );
}

/**
 * Opens and closes what is inside, and moves what is below little by little. While it
 * closes, it shows the last thing it had.
 */
export function Reveal({
  open,
  gap = 0,
  children,
}: {
  open: boolean;
  /** The gap of the parent, which must not be there while this is closed */
  gap?: number;
  children: ReactNode;
}) {
  const [progress] = useState(() => new Animated.Value(open ? 1 : 0));
  const [height, setHeight] = useState<number | null>(null);
  // Settled, nothing is cut and the height is free to change
  const [settled, setSettled] = useState(true);
  const [was, setWas] = useState(open);
  if (open !== was) {
    setWas(open);
    setSettled(false);
  }
  const last = useRef(children);
  useEffect(() => {
    if (open) last.current = children;
  }, [open, children]);

  const measured = height !== null;
  useEffect(() => {
    if (settled || !measured) return;
    const animation = go(progress, open ? 1 : 0, MOVE_MS);
    animation.start(({ finished }) => finished && setSettled(true));
    return () => animation.stop();
  }, [progress, open, settled, measured]);

  // Also not there for who uses a keyboard or a screen reader
  const present = open || !settled;
  return (
    <Animated.View
      style={
        settled && open
          ? undefined
          : {
              overflow: "hidden",
              height: measured
                ? progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, height],
                  })
                : 0,
              marginTop: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [-gap, 0],
              }),
              opacity: progress,
            }
      }
      pointerEvents={open ? "auto" : "none"}
    >
      {present && (
        <View
          style={{ flexShrink: 0 }}
          onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)}
        >
          {open ? children : last.current}
        </View>
      )}
    </Animated.View>
  );
}

/** False while what is inside of `Leaving` goes away */
const StaysContext = createContext(true);
export const useStays = () => useContext(StaysContext);
export const Stays = ({ children }: { children: ReactNode }) => (
  <StaysContext value={true}>{children}</StaysContext>
);

/**
 * For a sheet that is only there while it is open, as in `{isOpen && <SomeSheet />}`: it
 * stays, as it was, until it has gone down.
 */
export function Leaving({
  children,
  onGone,
}: {
  children: ReactNode;
  onGone?: () => void;
}) {
  const isHere = !!children;
  const [was, setWas] = useState(isHere);
  const [isGone, setIsGone] = useState(!isHere);
  // Each time it opens it begins again, also when the last one is still leaving
  const [turn, setTurn] = useState(0);
  if (isHere !== was) {
    setWas(isHere);
    setIsGone(false);
    if (isHere) setTurn(turn + 1);
  }
  const last = useRef(children);
  const latest = useRef(onGone);
  useEffect(() => {
    if (isHere) last.current = children;
    latest.current = onGone;
  });
  useEffect(() => {
    if (isHere || isGone) return;
    const timer = setTimeout(
      () => {
        setIsGone(true);
        latest.current?.();
      },
      still ? 0 : MOVE_MS + 40
    );
    return () => clearTimeout(timer);
  }, [isHere, isGone]);
  if (!isHere && isGone) return null;
  return (
    <StaysContext value={isHere}>
      <Fragment key={turn}>{isHere ? children : last.current}</Fragment>
    </StaysContext>
  );
}

/** How much of the page a sheet can take */
export const TALLEST = 0.94;

/**
 * Goes up from the bottom and back down. It can be dragged down to close, and up to take
 * almost the whole page. What it goes over gets darker with it, also while it is dragged.
 */
export function useRise({
  open,
  isNext,
  canDrag,
  around,
  onClose,
}: {
  open: boolean;
  /** It takes the place of another one, which was already up */
  isNext?: boolean;
  canDrag: boolean;
  /** The height of where it can be */
  around: { current: number };
  onClose: () => void;
}) {
  /** From 0, in its place, to 1, out of sight */
  const [down] = useState(() => new Animated.Value(isNext ? 0 : 1));
  const [height, setHeight] = useState<number | null>(null);
  const [isPresent, setIsPresent] = useState(open);
  if (open && !isPresent) setIsPresent(true);
  /** Its smallest height, in pixels. 0 when it only has the size of what is inside */
  const [tall] = useState(() => new Animated.Value(0));
  const [sheet, setSheet] = useState<unknown>(null);
  const latest = useRef({ open, height, onClose });
  useEffect(() => {
    latest.current = { open, height, onClose };
  });
  /** It was let go while it moved */
  const isLoose = useRef(false);

  const isMeasured = height !== null;
  useEffect(() => {
    if (!isPresent || (open && !isMeasured)) return;
    const animation = go(
      down,
      open ? 0 : 1,
      MOVE_MS,
      isLoose.current ? LET_GO : EASING
    );
    isLoose.current = false;
    animation.start(({ finished }) => {
      if (!finished || open) return;
      setIsPresent(false);
      setHeight(null);
      tall.setValue(0);
    });
    return () => animation.stop();
  }, [down, tall, open, isPresent, isMeasured]);

  const [drag] = useState(() => {
    // On the web, letting go is also a click
    let isDragged = false;
    let isTouched = false;
    /** Without being taller */
    let own = 0;
    let isTall = false;
    /** How much taller it was when it was caught, or less than 0 when it goes down */
    let from = 0;
    let place = 0;
    let movedAt = 0;
    const full = () => around.current * TALLEST;
    const room = () =>
      full() - (isTall ? own : (latest.current.height ?? full()));
    const put = (to: number) => {
      const most = room() < ROOM_PX ? 0 : room();
      // Past the end it only gives a little
      place = to > most ? most + (to - most) * 0.12 : to;
      if (place > 0 || isTall) {
        isTall = true;
        tall.setValue(own + Math.max(0, place));
      }
      down.setValue(Math.min(1, Math.max(0, -place / (own || 1))));
    };
    const begin = () => {
      isDragged = true;
      movedAt = Date.now();
      if (!isTall) own = latest.current.height ?? 0;
      // It can be caught while it still moves
      let isDown = 0;
      down.stopAnimation((now) => (isDown = now));
      tall.stopAnimation((now) => {
        from = isDown > 0 ? -isDown * own : isTall ? now - own : 0;
      });
      place = from;
    };
    const move = (dy: number) => {
      movedAt = Date.now();
      put(from - dy);
    };
    const toOwn = () => {
      if (!isTall) return;
      go(tall, own, MOVE_MS, LET_GO).start(({ finished }) => {
        if (!finished) return;
        isTall = false;
        tall.setValue(0);
      });
    };
    const letGo = (speed: number) => {
      setTimeout(() => (isDragged = false));
      const waited = Date.now() - movedAt;
      if (place > 0) {
        const all = room();
        down.setValue(0);
        if (all >= ROOM_PX && staysTall(place / all, speed, waited)) {
          go(tall, own + all, MOVE_MS, LET_GO).start();
        } else toOwn();
        return;
      }
      const back = () => {
        go(down, 0, MOVE_MS, LET_GO).start();
        toOwn();
      };
      if (!closesAt(-place / (own || 1), speed, waited)) return back();
      isLoose.current = true;
      isTall = false;
      latest.current.onClose();
      // Whoever opened it can want it to stay
      setTimeout(() => {
        if (!latest.current.open) return;
        isLoose.current = false;
        back();
      }, 60);
    };
    const { panHandlers } = PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
        latest.current.open && !isTouched && isUpOrDown(dx, dy) === true,
      onPanResponderGrant: begin,
      onPanResponderMove: (_, { dy }) => move(dy),
      onPanResponderRelease: (_, { vy }) => letGo(vy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderTerminate: () => letGo(0),
    });
    const fingers = {
      onTouch: (now: boolean) => (isTouched = now),
      begins: (dy: number, scrolled: number) =>
        latest.current.open &&
        movesSheet(dy, scrolled, room() - Math.max(0, isTall ? place : 0)),
      begin,
      move,
      letGo,
    };
    const forget = () => {
      isTall = false;
      place = 0;
    };
    return {
      handlers: panHandlers,
      isDragged: () => isDragged,
      fingers,
      forget,
    };
  });

  // On a phone, by almost anywhere
  useEffect(() => {
    if (sheet && canDrag) return dragsAnywhere(sheet, drag.fingers);
  }, [sheet, canDrag, drag]);
  useEffect(() => {
    if (!isPresent) drag.forget();
  }, [isPresent, drag]);

  return {
    isPresent,
    down,
    tall,
    setSheet,
    /** How far it is when it is out of sight. Until it is known, further than any screen */
    height: height ?? 4000,
    onLayout: ({ nativeEvent }: LayoutChangeEvent) =>
      setHeight(nativeEvent.layout.height),
    /** For its top */
    handle: {
      ...drag.handlers,
      style: { touchAction: "none", userSelect: "none" } as object,
    },
    /** Only when it was a press, and not the end of a drag */
    pressed: (then: () => void) => () => {
      if (!drag.isDragged()) then();
    },
  };
}

/**
 * Shows people what they asked to see in a page with other things: brings it into sight,
 * and a line around it comes and goes.
 */
export function Pointed({
  on,
  color,
  radius,
  onSeen,
  children,
}: {
  on: boolean;
  color: string;
  radius: number;
  /** So that it can be asked for again */
  onSeen: () => void;
  children: ReactNode;
}) {
  const [line] = useState(() => new Animated.Value(0));
  const place = useRef<ComponentRef<typeof View>>(null);
  const latest = useRef(onSeen);
  useEffect(() => {
    latest.current = onSeen;
  });
  useEffect(() => {
    if (!on) return;
    if (Platform.OS === "web") {
      (place.current as unknown as HTMLElement | null)?.scrollIntoView({
        behavior: still ? "auto" : "smooth",
        block: "nearest",
      });
    }
    // Not stopped when `on` changes, which happens right after this
    Animated.sequence([
      go(line, 1, ANSWER_MS),
      Animated.delay(900),
      go(line, 0, MOVE_MS * 2),
    ]).start();
    latest.current();
  }, [on, line]);
  return (
    <View ref={place}>
      {children}
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: radius,
          borderWidth: 2,
          borderColor: color,
          opacity: line,
        }}
      />
    </View>
  );
}

/** Changes a text, or what depends on it, by fading instead of replacing at once. */
export function Swap({
  text,
  children,
}: {
  text: string;
  children: (text: string) => ReactNode;
}) {
  const [opacity] = useState(() => new Animated.Value(1));
  const [shown, setShown] = useState(text);
  useEffect(() => {
    const animation =
      shown === text
        ? go(opacity, 1, FADE_MS * 2)
        : // Nothing to wait for when there was no text
          go(opacity, 0, shown ? FADE_MS : 0);
    animation.start(({ finished }) => finished && setShown(text));
    return () => animation.stop();
  }, [opacity, shown, text]);
  return (
    <Animated.View style={{ opacity, flexShrink: 1 }}>
      {children(shown)}
    </Animated.View>
  );
}

/**
 * One of some contents that are known from the start. One fades into the other while the
 * width follows, all in one movement. They are always there, so that their sizes are
 * known before moving.
 */
export function Morph({
  names,
  shown,
  children,
}: {
  names: string[];
  shown: string;
  children: (name: string) => ReactNode;
}) {
  const [sizes, setSizes] = useState<
    Record<string, { width: number; height: number }>
  >({});
  const size = sizes[shown];
  const [width] = useState(() => new Animated.Value(0));
  const target = size?.width;
  const placed = useRef(false);
  // Before it is painted, so that it isn't seen growing when the page opens
  useLayoutEffect(() => {
    if (target === undefined) return;
    if (!placed.current) {
      placed.current = true;
      return width.setValue(target);
    }
    const animation = go(width, target, ANSWER_MS);
    animation.start();
    return () => animation.stop();
  }, [width, target]);
  return (
    <Animated.View
      style={size && { width, height: size.height, overflow: "hidden" }}
    >
      {names.map((name) => (
        <Face
          key={name}
          on={name === shown}
          // Until its size is known, the one that shows gives the size
          floating={!!size || name !== shown}
          onSize={(next) => setSizes((all) => ({ ...all, [name]: next }))}
        >
          {children(name)}
        </Face>
      ))}
    </Animated.View>
  );
}

function Face({
  on,
  floating,
  onSize,
  children,
}: {
  on: boolean;
  floating: boolean;
  onSize: (size: { width: number; height: number }) => void;
  children: ReactNode;
}) {
  const progress = useSmooth(on ? 1 : 0, ANSWER_MS);
  return (
    <Animated.View
      aria-hidden={!on}
      pointerEvents="none"
      style={[
        {
          flexDirection: "row",
          // One is almost gone when the other starts, so that two texts aren't read at once
          opacity: progress.interpolate({
            inputRange: [0, 0.4, 1],
            outputRange: [0, 0, 1],
          }),
        },
        // Wider than any of them, so that the width that is moving doesn't cut the text
        floating && { position: "absolute", top: 0, left: 0, width: 600 },
      ]}
    >
      <View onLayout={({ nativeEvent }) => onSize(nativeEvent.layout)}>
        {children}
      </View>
    </Animated.View>
  );
}

/** Less than this is a press of someone whose hand moved a little */
const DRAG_PX = 5;
/** Pixels per millisecond: a quick flick is enough, without going far */
const FLICK = 0.3;
/** How much of the way to the next option has to be passed. More than half, so that a
 * hand that shakes in the middle doesn't change it back and forth */
const THRESHOLD = 0.6;
/** Someone who only goes past an option on the way to another doesn't choose it */
const STAY_MS = 120;

/**
 * Options side by side with the same width, where the chosen one can also be dragged. It
 * changes while it is dragged, and not only at the end.
 * The parts go in what is around them, in the row with them, and in `Thumb`.
 */
export function useSlide({
  index,
  count,
  onChange,
}: {
  index: number;
  count: number;
  onChange: (index: number) => void;
}) {
  const [position] = useState(() => new Animated.Value(index));
  /** The one under the thumb while it is dragged */
  const [over, setOver] = useState<number | null>(null);
  const width = useRef(0);
  // On the web, letting go is also a click
  const dragged = useRef(false);
  // The drag goes on while these change, so it can't start again with each of them
  const latest = useRef({ index, count, onChange });
  useEffect(() => {
    latest.current = { index, count, onChange };
  });

  useEffect(() => {
    if (dragged.current) return;
    const animation = go(position, index, MOVE_MS);
    animation.start();
    return () => animation.stop();
  }, [position, index]);

  const [drag] = useState(() => {
    let from = 0;
    let near = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const inside = (place: number) =>
      Math.min(latest.current.count - 1, Math.max(0, place));
    const choose = (next: number) => {
      clearTimeout(timer);
      if (next !== latest.current.index) latest.current.onChange(next);
    };
    const letGo = (next: number) => {
      setOver(null);
      choose(next);
      go(position, next, MOVE_MS).start();
      setTimeout(() => (dragged.current = false));
    };
    const responder = PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
        Math.abs(dx) > DRAG_PX && Math.abs(dx) > Math.abs(dy),
      onPanResponderGrant: () => {
        dragged.current = true;
        from = near = latest.current.index;
        position.stopAnimation();
      },
      onPanResponderMove: (_, { dx }) => {
        const place = inside(
          from + dx / (width.current / latest.current.count || 1)
        );
        position.setValue(place);
        if (Math.abs(place - near) < THRESHOLD) return;
        near = Math.round(place);
        setOver(near);
        clearTimeout(timer);
        timer = setTimeout(choose, STAY_MS, near);
      },
      onPanResponderRelease: (_, { vx }) => {
        const flicked = Math.abs(vx) > FLICK && near === from;
        letGo(flicked ? inside(from + Math.sign(vx)) : near);
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderTerminate: () => letGo(near),
    });
    return { handlers: responder.panHandlers, stop: () => clearTimeout(timer) };
  });
  useEffect(() => drag.stop, [drag]);

  return {
    position,
    /** The one that looks chosen now */
    shown: over ?? index,
    around: {
      ...drag.handlers,
      // Up and down still scrolls the page
      style: { touchAction: "pan-y", userSelect: "none" } as object,
    },
    row: {
      onLayout: ({ nativeEvent }: LayoutChangeEvent) =>
        (width.current = nativeEvent.layout.width),
    },
    /** Only when it was a press, and not the end of a drag */
    pressed: (then: () => void) => () => {
      if (!dragged.current) then();
    },
  };
}

/** For the name of an option, whose colour changes little by little. Only on the web. */
export const softColor = Platform.select({
  web: { transitionProperty: "color", transitionDuration: "250ms" } as object,
});

/** For what answers to the mouse and to a press. Only on the web. */
export const softPress = Platform.select({
  web: {
    transitionProperty: "background-color, transform",
    transitionDuration: "140ms",
  } as object,
});

/** Together with the keyboard of a phone. When it opens, the phone moves the page too, and
 * this only begins after it. Only on the web. */
export const softBottom = (isOpening: boolean) =>
  Platform.select({
    web: {
      transitionProperty: "bottom",
      transitionDuration: isOpening ? "260ms" : "340ms",
      transitionDelay: isOpening ? "70ms" : "0ms",
      transitionTimingFunction: "cubic-bezier(0.38, 0.7, 0.125, 1)",
    } as object,
  });
export const softOpacity = Platform.select({
  web: { transitionProperty: "opacity", transitionDuration: "120ms" } as object,
});

/** Behind the chosen one of some options with the same width. */
export function Thumb({
  position,
  count,
  style,
}: {
  position: Animated.Value;
  count: number;
  style: StyleProp<ViewStyle>;
}) {
  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          top: 0,
          bottom: 0,
          width: `${100 / count}%`,
          left: position.interpolate({
            inputRange: [0, count],
            outputRange: ["0%", "100%"],
          }),
        },
        style,
      ]}
    />
  );
}
