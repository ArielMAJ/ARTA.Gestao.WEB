import { ApiError } from "../src/lib/api";
import { clock, emailWait } from "../src/lib/email-wait";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it("waits a minute, for each person and each kind of email", () => {
  emailWait.start("reset", " Ana@Example.com ");
  expect(emailWait.left("reset", "ana@example.com")).toBe(60);
  expect(emailWait.left("confirm", "ana@example.com")).toBe(0);
  expect(emailWait.left("reset", "bia@example.com")).toBe(0);
  jest.advanceTimersByTime(59_500);
  expect(emailWait.left("reset", "ana@example.com")).toBe(1);
  jest.advanceTimersByTime(500);
  expect(emailWait.left("reset", "ana@example.com")).toBe(0);
});

it("learns from the server how long is left", () => {
  const refused = new ApiError("TOO_MANY_REQUESTS", 429, {}, 42);
  emailWait.learn("confirm", "7", refused);
  expect(emailWait.left("confirm", "7")).toBe(42);
  // Another problem doesn't make anyone wait
  emailWait.learn("confirm", "8", new ApiError("EMAIL_NOT_SENT", 503));
  expect(emailWait.left("confirm", "8")).toBe(0);
});

it("is read as in a clock", () => {
  expect([60, 42, 5].map(clock)).toEqual(["1:00", "0:42", "0:05"]);
});
