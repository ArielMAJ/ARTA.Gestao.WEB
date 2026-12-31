/** What the server asks the device to sign, and what the device answers */
export type Asked = Record<string, unknown>;
export type Signed = object;

/** Which words to say: only an iPhone calls it Face ID */
export type DeviceKind = "iphone" | "phone" | "computer";

/** Only on the web, for now. Null is who gave up in the window of the device. */
export const deviceKey = {
  kind: (): DeviceKind => "phone",
  isPossible: (): boolean => false,
  /** If this device itself has a face, a finger or a code */
  hasOwn: async (): Promise<boolean> => false,
  use: async (_: Asked): Promise<Signed | null> => null,
  make: async (_: Asked): Promise<Signed | null> => null,
};
