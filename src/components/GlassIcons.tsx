import type { ReactNode } from "react";
import { View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { gradient, AI_COLOR } from "./AiButton";

const round = { strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Drawn for the glass bar: filled, of parts with a gap between them, and all as heavy */
const DRAWN = {
  home: (color: string) => (
    <>
      <Path
        d="M2.7 11.9 12 3.7l9.3 8.2"
        fill="none"
        stroke={color}
        strokeWidth={2}
        {...round}
      />
      <Path
        fill={color}
        d="M12 6.55l6.9 6.08v6.97a2 2 0 0 1-2 2h-2.5v-4.7a1 1 0 0 0-1-1h-2.8a1 1 0 0 0-1 1v4.7H7.1a2 2 0 0 1-2-2v-6.97z"
      />
    </>
  ),
  services: (color: string) => (
    <>
      <Rect x={8.6} y={1.7} width={6.8} height={4.3} rx={1.5} fill={color} />
      <Path
        fill={color}
        fillRule="evenodd"
        d="M7.4 3.7v1.2a2.2 2.2 0 0 0 2.2 2.2h4.8a2.2 2.2 0 0 0 2.2-2.2V3.7c1.6.1 2.7 1.3 2.7 2.9v12.6a3 3 0 0 1-3 3H7.7a3 3 0 0 1-3-3V6.6c0-1.6 1.1-2.8 2.7-2.9zM8.7 10.9a.8.8 0 0 0 0 1.6h6.6a.8.8 0 0 0 0-1.6zm0 4.2a.8.8 0 0 0 0 1.6h4a.8.8 0 0 0 0-1.6z"
      />
    </>
  ),
  expenses: (color: string) => (
    <Path
      fill={color}
      fillRule="evenodd"
      stroke={color}
      strokeWidth={0.8}
      strokeLinejoin="round"
      d="M7.7 2.2h8.6a2.7 2.7 0 0 1 2.7 2.7v16.7l-2.33-1.8-2.33 1.8L12 19.8l-2.34 1.8-2.33-1.8L5 21.6V4.9a2.7 2.7 0 0 1 2.7-2.7zM8.7 6.5a1.15 1.15 0 0 0 0 2.3h6.6a1.15 1.15 0 0 0 0-2.3zm0 4.9a1.15 1.15 0 0 0 0 2.3h3.4a1.15 1.15 0 0 0 0-2.3z"
    />
  ),
  company: (color: string) => (
    <>
      <Path
        fill={color}
        fillRule="evenodd"
        d="M5.7 2.5h6.6a2.2 2.2 0 0 1 2.2 2.2v16.8h-3.3v-3a.8.8 0 0 0-.8-.8H7.6a.8.8 0 0 0-.8.8v3H3.5V4.7a2.2 2.2 0 0 1 2.2-2.2zM6.4 6v2.2h1.8V6zm3.4 0v2.2h1.8V6zm-3.4 4.2v2.2h1.8v-2.2zm3.4 0v2.2h1.8v-2.2zM6.4 14.2v1.4h1.8v-1.4zm3.4 0v1.4h1.8v-1.4z"
      />
      <Path
        fill={color}
        d="M16 9h2.4a2.1 2.1 0 0 1 2.1 2.1v9.4a1 1 0 0 1-1 1H16z"
      />
    </>
  ),
  menu: (color: string) => (
    <Path
      d="M3.7 6.3h16.6M3.7 12h16.6M3.7 17.7h16.6"
      fill="none"
      stroke={color}
      strokeWidth={2.1}
      {...round}
    />
  ),
  gift: (color: string) => (
    <>
      <Path
        d="M12 6.6C10.9 3.3 9.5 2.5 8.3 2.5a2.05 2.05 0 0 0 0 4.1zm0 0c1.1-3.3 2.5-4.1 3.7-4.1a2.05 2.05 0 0 1 0 4.1z"
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        {...round}
      />
      <Path
        fill={color}
        d="M4.2 7.7h7v4.1H2.7V9.2a1.5 1.5 0 0 1 1.5-1.5zm8.6 0h7a1.5 1.5 0 0 1 1.5 1.5v2.6h-8.5zM4 13.4h7.2v8.1H6.5A2.5 2.5 0 0 1 4 19zm8.8 0H20V19a2.5 2.5 0 0 1-2.5 2.5h-4.7z"
      />
    </>
  ),
  add: (color: string) => (
    <Path
      d="M12 4.5v15M4.5 12h15"
      fill="none"
      stroke={color}
      strokeWidth={2.4}
      {...round}
    />
  ),
  camera: (color: string) => (
    <Path
      fill={color}
      fillRule="evenodd"
      d="M9.3 4h5.4c.6 0 1.15.3 1.5.8l.95 1.45H19c1.65 0 3 1.35 3 3v7.9c0 1.65-1.35 3-3 3H5c-1.65 0-3-1.35-3-3v-7.9c0-1.65 1.35-3 3-3h1.85L7.8 4.8c.35-.5.9-.8 1.5-.8zM12 8.7a4.3 4.3 0 1 0 0 8.6 4.3 4.3 0 0 0 0-8.6zm0 1.8a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"
    />
  ),
  mic: (color: string) => (
    <>
      <Rect x={8.6} y={1.8} width={6.8} height={12.4} rx={3.4} fill={color} />
      <Path
        d="M5.3 10.7v.4a6.7 6.7 0 0 0 13.4 0v-.4M12 17.9v3.6M8.7 21.6h6.6"
        fill="none"
        stroke={color}
        strokeWidth={1.7}
        {...round}
      />
    </>
  ),
  sidebar: (color: string) => (
    <Path
      d="M6.5 4h11a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4h-11a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4zM9 4v16M5.3 8h.9M5.3 11h.9"
      fill="none"
      stroke={color}
      strokeWidth={1.8}
      {...round}
    />
  ),
} satisfies Record<string, (color: string) => ReactNode>;
export type GlassIconName = keyof typeof DRAWN;

export function GlassIcon({
  name,
  color,
  size = 24,
}: {
  name: GlassIconName;
  color: string;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {DRAWN[name](color)}
    </Svg>
  );
}

/** The assistant, as an app of its own */
export function AssistantMark({ size = 34 }: { size?: number }) {
  const star = Math.round(size * 0.68);
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size * 0.3,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: AI_COLOR,
        },
        gradient,
        {
          boxShadow:
            "inset 0 0 0 0.5px rgba(255,255,255,0.35), inset 1px 1.5px 1px -0.5px rgba(255,255,255,0.75), inset -1px -1.5px 1px -0.5px rgba(255,255,255,0.35), 0 1px 3px rgba(40,40,120,0.3)",
        },
      ]}
    >
      <Svg width={star} height={star} viewBox="0 0 24 24" aria-hidden>
        <Path
          fill="#FFFFFF"
          d="M10.5 4.2c.35 0 .6.25.7.6.85 4.2 2.5 5.85 6.7 6.700.35.1.6.35.6.7s-.25.6-.6.7c-4.200.85-5.85 2.5-6.7 6.7-.1.35-.35.6-.7.6s-.6-.25-.7-.6c-.85-4.2-2.5-5.85-6.7-6.7-.35-.1-.6-.35-.6-.7s.25-.6.6-.7c4.2-.85 5.85-2.5 6.7-6.700.1-.35.35-.6.7-.6z"
        />
        <Path
          fill="#FFFFFF"
          opacity={0.72}
          d="M18.6 2.2c.2 0 .35.15.4.35.35 1.7 1.05 2.4 2.75 2.750.2.05.35.2.35.4s-.15.35-.35.4c-1.700.35-2.4 1.05-2.75 2.75-.05.2-.2.35-.4.35s-.35-.15-.4-.35c-.35-1.7-1.05-2.4-2.75-2.75-.2-.05-.35-.2-.35-.4s.15-.35.35-.4c1.7-.35 2.4-1.05 2.75-2.750.05-.2.2-.35.4-.35z"
        />
      </Svg>
    </View>
  );
}
