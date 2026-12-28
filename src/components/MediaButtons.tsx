import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Image, Platform, Pressable, View } from "react-native";
import { useLimits } from "@/lib/me";
import { type Media, fromPhoto, fromRecording } from "@/lib/media";
import { RADIUS, useIsWide, useTheme } from "@/lib/theme";
import { Actions } from "./Actions";
import { useSmooth } from "./motion";
import { Icon, Row, Text } from "./ui";

export type MediaInput = ReturnType<typeof useMediaInput>;

/** Photos of the camera or of the phone, and what someone says. */
export function useMediaInput({
  room,
  onAdd,
  onProblem,
}: {
  /** How many more can be added */
  room: number;
  onAdd: (media: Media[]) => void;
  onProblem: (message: string) => void;
}) {
  const { t } = useTranslation();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const { longest_audio: longest, photo_mb } = useLimits();
  const [seconds, setSeconds] = useState<number | null>(null);
  const isRecording = seconds !== null;
  /** A big photo takes a moment to be made smaller */
  const [preparing, setPreparing] = useState<Media["kind"] | null>(null);

  const pick = async (from: "camera" | "library") => {
    try {
      if (from === "camera") {
        const { granted } = await ImagePicker.requestCameraPermissionsAsync();
        if (!granted) return onProblem(t("capture.noCamera"));
      }
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ["images"],
        quality: 1,
        allowsMultipleSelection: from === "library",
        selectionLimit: room,
      };
      const chosen =
        from === "camera"
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);
      if (chosen.canceled) return;
      setPreparing("image");
      onAdd(
        await Promise.all(
          chosen.assets.map(({ uri, width, height }) =>
            fromPhoto(uri, width, height, photo_mb * 1024 * 1024)
          )
        )
      );
    } catch {
      onProblem(t("capture.badPhoto"));
    } finally {
      setPreparing(null);
    }
  };

  const stop = async () => {
    setSeconds(null);
    setPreparing("audio");
    try {
      await recorder.stop();
      if (recorder.uri) onAdd([await fromRecording(recorder.uri)]);
    } catch {
      onProblem(t("capture.badAudio"));
    } finally {
      setPreparing(null);
    }
  };
  /** Without using what was said */
  const cancel = async () => {
    setSeconds(null);
    await recorder.stop().catch(() => null);
  };
  const record = async () => {
    try {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) return onProblem(t("capture.noMicrophone"));
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setSeconds(0);
    } catch {
      onProblem(t("capture.noMicrophone"));
    }
  };
  const stopNow = useRef(stop);
  stopNow.current = stop;
  useEffect(() => {
    if (!isRecording) return;
    const timer = setInterval(
      () => setSeconds((now) => (now === null ? null : now + 1)),
      1000
    );
    return () => clearInterval(timer);
  }, [isRecording]);
  useEffect(() => {
    if (seconds !== null && seconds >= longest) void stopNow.current();
  }, [seconds, longest]);

  const clock = (all: number) =>
    `${Math.floor(all / 60)}:${String(all % 60).padStart(2, "0")}`;
  const time = `${clock(seconds ?? 0)} / ${clock(longest)}`;
  return { pick, record, stop, cancel, isRecording, preparing, time };
}

/** What was chosen or said, before it is sent. */
export function MediaList({
  media,
  onChange,
}: {
  media: Media[];
  onChange: (media: Media[]) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <Row wrap gap={10}>
      {media.map((one, index) => (
        <View key={one.uri}>
          {one.kind === "image" ? (
            <Image
              source={{ uri: one.uri }}
              accessibilityLabel={t("capture.photoNumber", {
                number: index + 1,
              })}
              style={{
                width: 84,
                height: 112,
                borderRadius: RADIUS.control,
                backgroundColor: theme.sunken,
              }}
            />
          ) : (
            <View
              accessibilityLabel={t("capture.recording")}
              style={{
                width: 84,
                height: 112,
                borderRadius: RADIUS.control,
                backgroundColor: theme.accentSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="mic" size={26} color={theme.accent} />
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("common.remove")}
            onPress={() => onChange(media.filter((it) => it !== one))}
            style={{
              position: "absolute",
              top: -10,
              right: -10,
              width: 44,
              height: 44,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: 26,
                height: 26,
                borderRadius: 13,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: theme.action,
              }}
            >
              <Icon name="x" size={15} color={theme.onAction} />
            </View>
          </Pressable>
        </View>
      ))}
    </Row>
  );
}

/** Photos and recordings, which only go when the person asks to read them. */
export function MediaButtons({
  media,
  onChange,
  onProblem,
}: {
  media: Media[];
  onChange: (media: Media[]) => void;
  onProblem: (message: string) => void;
}) {
  const { t } = useTranslation();
  const wide = useIsWide();
  const { files: most } = useLimits();
  const latest = useRef(media);
  latest.current = media;
  const isFull = media.length >= most;
  const { pick, record, stop, isRecording, time } = useMediaInput({
    room: most - media.length,
    onAdd: (more) => onChange([...latest.current, ...more].slice(0, most)),
    onProblem,
  });
  return (
    <View style={{ gap: 12 }}>
      {media.length > 0 && <MediaList media={media} onChange={onChange} />}
      {isRecording ? (
        <Row>
          <Pulse />
          <Text kind="figure" style={{ minWidth: 44 }}>
            {time}
          </Text>
          <Actions
            main={{ icon: "square", label: t("capture.stop"), onPress: stop }}
          />
        </Row>
      ) : (
        <Actions
          start
          others={[
            // On a computer, the same button of the photos already asks for a file
            (Platform.OS !== "web" || !wide) && {
              icon: "camera",
              label: t("capture.takePhoto"),
              disabled: isFull,
              onPress: () => void pick("camera"),
            },
            {
              icon: "image",
              label: t("capture.choosePhotos"),
              disabled: isFull,
              onPress: () => void pick("library"),
            },
            {
              icon: "mic",
              label: t("capture.record"),
              disabled: isFull,
              onPress: () => void record(),
            },
          ]}
        />
      )}
    </View>
  );
}

/** Says that the microphone is on. */
export function Pulse({ color }: { color?: string }) {
  const theme = useTheme();
  const [isBig, setIsBig] = useState(true);
  useEffect(() => {
    const timer = setInterval(() => setIsBig((big) => !big), 600);
    return () => clearInterval(timer);
  }, []);
  const size = useSmooth(isBig ? 1 : 0.6, 600);
  return (
    <Animated.View
      aria-hidden
      style={{
        width: 14,
        height: 14,
        borderRadius: 7,
        backgroundColor: color ?? theme.danger,
        transform: [{ scale: size }],
      }}
    />
  );
}
