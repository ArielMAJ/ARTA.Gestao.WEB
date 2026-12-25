import { listToasts, timeToRead, toast } from "../src/lib/toasts";

const texts = () => listToasts().map(({ text }) => text);
afterEach(toast.clear);

it("stay longer when there is more to read, up to a point", () => {
  expect(timeToRead("Não.")).toBe(5000);
  expect(timeToRead("a".repeat(80))).toBe(7800);
  expect(timeToRead("a".repeat(900))).toBe(10_000);
});

it("don't repeat what is already there, or cover the page", () => {
  toast.show("Um.");
  toast.show("Um.");
  expect(listToasts()).toMatchObject([{ text: "Um.", times: 2 }]);
  for (const text of ["Dois.", "Três.", "Quatro."]) toast.show(text);
  expect(texts()).toEqual(["Dois.", "Três.", "Quatro."]);
});

it("leave when it is tried again, and come back when it fails again", () => {
  toast.show("Um.");
  toast.hide("Um.");
  expect(listToasts()[0].leaving).toBe(true);
  toast.show("Um.", "late");
  expect(listToasts()[0]).toMatchObject({ leaving: false, tone: "late" });
  toast.hide("Outro.");
  expect(texts()).toEqual(["Um."]);
});
