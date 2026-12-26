const USER_AGENT = "VinylDiary/0.1 +http://localhost";
const RATE_LIMIT = 60;
const RATE_WINDOW_MS = 60_000;

const requestTimes: number[] = [];

export function keysAreSet() {
  const key = process.env.DISCOGS_CONSUMER_KEY?.trim() ?? "";
  const secret = process.env.DISCOGS_CONSUMER_SECRET?.trim() ?? "";
  return key.length > 0 && secret.length > 0;
}

export function allowDiscogsRequest() {
  const now = Date.now();
  while (requestTimes.length > 0 && now - requestTimes[0] >= RATE_WINDOW_MS) {
    requestTimes.shift();
  }
  if (requestTimes.length >= RATE_LIMIT) {
    return false;
  }
  requestTimes.push(now);
  return true;
}

export function discogsHeaders() {
  const key = process.env.DISCOGS_CONSUMER_KEY!.trim();
  const secret = process.env.DISCOGS_CONSUMER_SECRET!.trim();
  return {
    "User-Agent": USER_AGENT,
    Authorization: `Discogs key=${key}, secret=${secret}`,
  };
}

export function missingKeysResponse() {
  return Response.json(
    {
      configured: false,
      message: "Ключ Discogs ещё не задан.",
    },
    { status: 200 },
  );
}
