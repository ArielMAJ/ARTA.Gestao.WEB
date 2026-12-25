import { toWav } from "./wav";

export interface Media {
  uri: string;
  kind: "image" | "audio";
  part: Blob | { uri: string; name: string; type: string };
}

/** Enough to read small handwriting, and small enough to go in seconds by a phone */
const LONGEST = 1800;

export async function fromPhoto(uri: string): Promise<Media> {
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
  const blob = await new Promise<Blob | null>((done) =>
    canvas.toBlob(done, "image/jpeg", 0.82)
  );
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
