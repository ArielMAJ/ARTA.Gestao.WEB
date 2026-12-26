import { toWav } from "./wav";

export interface Media {
  uri: string;
  kind: "image" | "audio";
  part: Blob | { uri: string; name: string; type: string };
}

/** Enough to read small handwriting, and small enough to go in seconds by a phone */
const LONGEST = 1800;

export async function fromPhoto(
  uri: string,
  _width?: number,
  _height?: number,
  biggest = Infinity
): Promise<Media> {
  const image = new Image();
  image.src = uri;
  // It also turns it to the right side, as the photo says
  await image.decode();
  const scale = Math.min(
    1,
    LONGEST / Math.max(image.naturalWidth, image.naturalHeight)
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  const context = canvas.getContext("2d")!;
  // Behind the ones that are transparent
  context.fillStyle = "#FFFFFF";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  let blob: Blob | null = null;
  // Most of them are small enough at once
  for (const quality of [0.82, 0.65, 0.45, 0.3]) {
    blob = await new Promise<Blob | null>((done) =>
      canvas.toBlob(done, "image/jpeg", quality)
    );
    if (blob && blob.size <= biggest) break;
  }
  if (!blob) throw new Error("This photo can't be read");
  return { uri: URL.createObjectURL(blob), kind: "image", part: blob };
}

/** Each browser records in its own format, and models don't take all of them. */
export async function fromRecording(uri: string): Promise<Media> {
  const recorded = await (await fetch(uri)).arrayBuffer();
  const context = new OfflineAudioContext(1, 1, 16_000);
  const sound = await context.decodeAudioData(recorded);
  const blob = new Blob([toWav(sound.getChannelData(0), sound.sampleRate)], {
    type: "audio/wav",
  });
  return { uri: URL.createObjectURL(blob), kind: "audio", part: blob };
}

/** What the server takes in one request, with some room */
const MOST_TOGETHER = 3.9 * 1024 * 1024;

/** Many photos and an audio can be too much: the photos share what is left. */
export async function fitTogether(media: Media[]): Promise<Media[]> {
  const sizeOf = ({ part }: Media) => (part instanceof Blob ? part.size : 0);
  const sum = (some: Media[]) =>
    some.reduce((all, one) => all + sizeOf(one), 0);
  if (sum(media) <= MOST_TOGETHER) return media;
  const photos = media.filter(({ kind }) => kind === "image");
  const left =
    MOST_TOGETHER - sum(media.filter((one) => !photos.includes(one)));
  const each = left / photos.length;
  return Promise.all(
    media.map((one) =>
      one.kind === "image" && sizeOf(one) > each
        ? fromPhoto(one.uri, 0, 0, each)
        : one
    )
  );
}
