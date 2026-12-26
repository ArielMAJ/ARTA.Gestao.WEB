import Svg, { Path, Rect } from "react-native-svg";

/** The icon of the app: what was written, highlighted and checked. */
export function AppMark({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024" aria-hidden>
      <Rect width={1024} height={1024} rx={236} fill="#10243F" />
      <Path
        d="M252 330H772M252 500H620"
        stroke="#F1F5FA"
        strokeWidth={64}
        strokeLinecap="round"
      />
      <Path
        d="M232 694 792 676"
        stroke="#E8F364"
        strokeWidth={150}
        strokeLinecap="round"
      />
      <Path
        d="m300 690 62 60 118-130"
        fill="none"
        stroke="#10243F"
        strokeWidth={52}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
