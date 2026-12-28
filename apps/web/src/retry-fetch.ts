const TRIES = 6;

/**
 * `fetch` that asks again when the connection drops. Some Cloudflare servers close the connection of
 * a browser older than Chromium 94 at its second request, and do so before reading it: asking again,
 * on the new connection the browser opens, is safe even for a POST.
 */
export function retryFetch(send: typeof fetch, pauseMs = 60): typeof fetch {
  const attempt = async (tries: number, ...request: Parameters<typeof fetch>): Promise<Response> => {
    try {
      return await send(...request);
    } catch (error) {
      if (tries === TRIES) throw error;
      await new Promise((resolve) => setTimeout(resolve, pauseMs * tries));
      return attempt(tries + 1, ...request);
    }
  };
  return (...request) => attempt(1, ...request);
}
