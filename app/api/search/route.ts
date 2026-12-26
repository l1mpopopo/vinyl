import {
  allowDiscogsRequest,
  discogsHeaders,
  keysAreSet,
} from "@/lib/discogs";

const DISCOGS_SEARCH_URL = "https://api.discogs.com/database/search";

type SearchResult = {
  id: number;
  title: string;
  artist: string | null;
  year: string | null;
  discogsUrl: string | null;
};

function splitTitle(rawTitle: string) {
  const separator = " - ";
  const index = rawTitle.indexOf(separator);
  if (index <= 0) {
    return { artist: null, title: rawTitle };
  }
  return {
    artist: rawTitle.slice(0, index).trim() || null,
    title: rawTitle.slice(index + separator.length).trim() || rawTitle,
  };
}

function toDiscogsPageUrl(uri: unknown) {
  if (typeof uri !== "string" || uri.length === 0) {
    return null;
  }
  if (uri.startsWith("https://www.discogs.com/")) {
    return uri;
  }
  if (uri.startsWith("/")) {
    return `https://www.discogs.com${uri}`;
  }
  return null;
}

function mapResult(item: Record<string, unknown>): SearchResult | null {
  if (typeof item.id !== "number" || typeof item.title !== "string") {
    return null;
  }
  const { artist, title } = splitTitle(item.title);
  const yearValue = item.year;
  const year =
    typeof yearValue === "number"
      ? String(yearValue)
      : typeof yearValue === "string" && yearValue.trim() !== "" && yearValue !== "0"
        ? yearValue.trim()
        : null;

  return {
    id: item.id,
    title,
    artist,
    year,
    discogsUrl: toDiscogsPageUrl(item.uri),
  };
}

export async function GET(request: Request) {
  if (!keysAreSet()) {
    return Response.json(
      {
        configured: false,
        message: "Ключ Discogs ещё не задан.",
        results: [],
      },
      { status: 200 },
    );
  }

  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (!query) {
    return Response.json(
      { configured: true, message: "Введите название или исполнителя.", results: [] },
      { status: 400 },
    );
  }

  if (!allowDiscogsRequest()) {
    return Response.json(
      {
        configured: true,
        message: "Слишком много запросов. Подождите минуту и попробуйте снова.",
        results: [],
      },
      { status: 429 },
    );
  }

  const discogsUrl = new URL(DISCOGS_SEARCH_URL);
  discogsUrl.searchParams.set("q", query);
  discogsUrl.searchParams.set("type", "release");

  let discogsResponse: Response;
  try {
    discogsResponse = await fetch(discogsUrl, {
      headers: discogsHeaders(),
      cache: "no-store",
    });
  } catch {
    return Response.json(
      {
        configured: true,
        message: "Не удалось связаться с Discogs.",
        results: [],
      },
      { status: 502 },
    );
  }

  if (discogsResponse.status === 429) {
    return Response.json(
      {
        configured: true,
        message: "Discogs временно ограничил число запросов. Подождите минуту.",
        results: [],
      },
      { status: 429 },
    );
  }

  if (!discogsResponse.ok) {
    return Response.json(
      {
        configured: true,
        message: "Discogs не вернул результаты поиска.",
        results: [],
      },
      { status: 502 },
    );
  }

  let payload: unknown;
  try {
    payload = await discogsResponse.json();
  } catch {
    return Response.json(
      {
        configured: true,
        message: "Discogs вернул неожиданный ответ.",
        results: [],
      },
      { status: 502 },
    );
  }

  const rawResults =
    payload &&
    typeof payload === "object" &&
    "results" in payload &&
    Array.isArray(payload.results)
      ? payload.results
      : [];

  const results = rawResults
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map(mapResult)
    .filter((item): item is SearchResult => item !== null);

  return Response.json({ configured: true, results });
}
