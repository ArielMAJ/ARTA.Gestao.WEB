import app from "../app.json";
import project from "../package.json";

it("is the same version in both places", () => {
  expect(app.expo.version).toBe(project.version);
});
