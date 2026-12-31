const mockGet = jest.fn();
const mockMake = jest.fn();
let mockIsAble = true;
jest.mock("@simplewebauthn/browser", () => ({
  browserSupportsWebAuthn: () => mockIsAble,
  platformAuthenticatorIsAvailable: () => Promise.reject(new Error("old")),
  startAuthentication: (options: unknown) => mockGet(options),
  startRegistration: (options: unknown) => mockMake(options),
}));

import { deviceKey } from "../src/lib/device-key.web";

function browser(userAgent: string, isInFrame = false) {
  const self = {};
  const all = {
    window: { self, top: isInFrame ? {} : self },
    navigator: { userAgent },
  };
  for (const [name, value] of Object.entries(all))
    Object.defineProperty(globalThis, name, { value, configurable: true });
}
const failed = (name: string) => Object.assign(new Error(name), { name });

beforeEach(() => {
  mockIsAble = true;
  browser("Mozilla/5.0 (Windows NT 10.0) Chrome/150");
});

it.each([
  ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) Safari", "iphone"],
  ["Mozilla/5.0 (Linux; Android 16) Chrome/150 Mobile Safari", "phone"],
  ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari", "computer"],
])("%s is of the kind %s", (agent, kind) => {
  browser(agent);
  expect(deviceKey.kind()).toBe(kind);
});

it("is only offered where it can work", () => {
  expect(deviceKey.isPossible()).toBe(true);
  // ARTA.SSO refuses what comes from inside of another site
  browser("Chrome", true);
  expect(deviceKey.isPossible()).toBe(false);
  browser("Chrome");
  mockIsAble = false;
  expect(deviceKey.isPossible()).toBe(false);
});

it("a browser that doesn't know if it has a finger has none", async () => {
  expect(await deviceKey.hasOwn()).toBe(false);
});

it("gives what the device signed, for what the server asked", async () => {
  const asked = { challenge: "abc" };
  mockGet.mockResolvedValue({ id: "1" });
  mockMake.mockResolvedValue({ id: "2" });
  expect(await deviceKey.use(asked)).toEqual({ id: "1" });
  expect(await deviceKey.make(asked)).toEqual({ id: "2" });
  expect(mockGet).toHaveBeenCalledWith({ optionsJSON: asked });
  expect(mockMake).toHaveBeenCalledWith({ optionsJSON: asked });
});

it.each(["NotAllowedError", "AbortError"])(
  "%s is who gave up, and isn't a problem",
  async (name) => {
    mockGet.mockRejectedValue(failed(name));
    expect(await deviceKey.use({})).toBeNull();
  }
);

it.each([
  ["InvalidStateError", "PASSKEY_KNOWN"],
  ["SecurityError", "PASSKEY_REFUSED"],
])("%s is said as %s", async (name, code) => {
  mockMake.mockRejectedValue(failed(name));
  await expect(deviceKey.make({})).rejects.toMatchObject({ code });
});
