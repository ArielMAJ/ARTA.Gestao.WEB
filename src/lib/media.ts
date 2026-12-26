import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

/** A photo or a recording, ready to go */
export interface Media {
  uri: string;
  kind: "image" | "audio";
  /** What goes in the request. Phones take it from its address */
  part: Blob | { uri: string; name: string; type: string };
}

/** Enough to read small handwriting, and small enough to go in seconds by a phone */
const LONGEST = 1800;

export async function shrink(uri: string, width: number, height: number) {
  const image = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > LONGEST) {
    image.resize(width > height ? { width: LONGEST } : { height: LONGEST });
  }
  const ready = await image.renderAsync();
  return ready.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
}

export async function fromPhoto(
  uri: string,
  width: number,
  height: number,
  _biggest?: number
): Promise<Media> {
  const small = await shrink(uri, width, height);
  return {
    uri: small.uri,
    kind: "image",
    part: { uri: small.uri, name: "photo.jpg", type: "image/jpeg" },
  };
}

export async function fromRecording(uri: string): Promise<Media> {
  return {
    uri,
    kind: "audio",
    part: { uri, name: "audio.m4a", type: "audio/mp4" },
  };
}

/** What a request can have. Here the photos are always small enough */
export const fitTogether = async (media: Media[]): Promise<Media[]> => media;
