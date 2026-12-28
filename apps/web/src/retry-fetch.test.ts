import { expect, it, vi } from "vitest";
import { retryFetch } from "./retry-fetch";

it("asks again until the connection holds", async () => {
  const answer = new Response("ok");
  const send = vi.fn<typeof fetch>().mockRejectedValueOnce(new TypeError("dropped")).mockRejectedValueOnce(new TypeError("dropped")).mockResolvedValue(answer);
  expect(await retryFetch(send, 0)("/api/rooms", { method: "POST" })).toBe(answer);
  expect(send).toHaveBeenCalledTimes(3);
});

it("gives up with the browser's own error", async () => {
  const send = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("offline"));
  await expect(retryFetch(send, 0)("/api/rooms")).rejects.toThrow("offline");
  expect(send).toHaveBeenCalledTimes(6);
});
