import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { askAgain } from "@/lib/ask-again";

it("doesn't keep an answer from before the change, not even of the first time", async () => {
  const queries = new QueryClient();
  let saved = "before";
  const answers: (() => void)[] = [];
  const list = new QueryObserver(queries, {
    queryKey: ["company", "1", "chats"],
    queryFn: () => {
      const now = saved;
      return new Promise<string>((done) => answers.push(() => done(now)));
    },
  });
  const stop = list.subscribe(() => {});
  expect(answers).toHaveLength(1);

  saved = "after";
  const asked = askAgain(queries, ["company", "1"]);
  await new Promise((done) => setTimeout(done));
  answers.forEach((answer) => answer());
  await asked;
  expect(list.getCurrentResult().data).toBe("after");
  stop();
  queries.clear();
});
