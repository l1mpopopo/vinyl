import {
  allowDiscogsRequest,
  discogsHeaders,
  keysAreSet,
} from "@/lib/discogs";

type ReleaseCard = {
  id: number;
  title: string | null;
  artist: string | null;
  year: string | null;
  format: string | null;
  country: string | null;
  label: string | null;
  catalogNumber: string | null;
  coverUrl: string | null;
  discogsUrl: string | null;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function presentText(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value) && value !== 0) {
    return String(value);
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed && trimmed !== "0") {
      return trimmed;
    }
  }
  return null;
}

function joinPresent(values: Array<string | null>) {
  const unique = [...new Set(values.filter((value): value is string => Boolean(value)))];
  return unique.length > 0 ? unique.join(", ") : null;
}

function artistFromRelease(payload: Record<string, unknown>) {
  if (!Array.isArray(payload.artists)) {
    return presentText(payload.artists_sort);
  }
  const names = payload.artists.map((item) => {
    const artist = asRecord(item);
    return artist ? presentText(artist.name) : null;
  });
  return joinPresent(names) ?? presentText(payload.artists_sort);
}

function formatFromRelease(payload: Record<string, unknown>) {
  if (!Array.isArray(payload.formats)) {
    return null;
  }
  const parts = payload.formats.flatMap((item) => {
    const format = asRecord(item);
    if (!format) {
      return [];
    }
    const descriptions = Array.isArray(format.descriptions)
      ? format.descriptions.map((entry) => presentText(entry))
      : [];
    return [presentText(format.name), ...descriptions];
  });
  return joinPresent(parts);
}

function labelsFromRelease(payload: Record<string, unknown>) {
  if (!Array.isArray(payload.labels)) {
    return { label: null, catalogNumber: null };
  }
  const labels: Array<string | null> = [];
  const catalogNumbers: Array<string | null> = [];
  for (const item of payload.labels) {
    const label = asRecord(item);
    if (!label) {
      continue;
    }
    labels.push(presentText(label.name));
    catalogNumbers.push(presentText(label.catno));
  }
  return {
    label: joinPresent(labels),
    catalogNumber: joinPresent(catalogNumbers),
  };
}

function coverUrlFromRelease(payload: Record<string, unknown>) {
  if (!Array.isArray(payload.images) || payload.images.length === 0) {
    return null;
  }
  const images = payload.images
    .map((item) => asRecord(item))
    .filter((item): item is Record<string, unknown> => item !== null);
  const primary = images.find((image) => image.type === "primary") ?? images[0];
  return typeof primary?.uri === "string" && primary.uri.length > 0 ? primary.uri : null;
}

function discogsPageUrl(payload: Record<string, unknown>, releaseId: number) {
  if (typeof payload.uri === "string" && payload.uri.startsWith("https://www.discogs.com/")) {
    return payload.uri;
  }
  return `https://www.discogs.com/release/${releaseId}`;
}

function mapRelease(payload: Record<string, unknown>, releaseId: number): ReleaseCard {
  const labels = labelsFromRelease(payload);
  return {
    id: typeof payload.id === "number" ? payload.id : releaseId,
    title: presentText(payload.title),
    artist: artistFromRelease(payload),
    year: presentText(payload.year),
    format: formatFromRelease(payload),
    country: presentText(payload.country),
    label: labels.label,
    catalogNumber: labels.catalogNumber,
    coverUrl: coverUrlFromRelease(payload),
    discogsUrl: discogsPageUrl(payload, releaseId),
  };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!keysAreSet()) {
    return Response.json(
      {
        configured: false,
        message: "Ключ Discogs ещё не задан.",
        release: null,
      },
      { status: 200 },
    );
  }

  const { id } = await params;
  if (!/^[1-9]\d*$/.test(id)) {
    return Response.json(
      { configured: true, message: "Некорректный номер издания.", release: null },
      { status: 400 },
    );
  }

  if (!allowDiscogsRequest()) {
    return Response.json(
      {
        configured: true,
        message: "Слишком много запросов. Подождите минуту и попробуйте снова.",
        release: null,
      },
      { status: 429 },
    );
  }

  const releaseId = Number(id);
  let discogsResponse: Response;
  try {
    discogsResponse = await fetch(`https://api.discogs.com/releases/${releaseId}`, {
      headers: discogsHeaders(),
      cache: "no-store",
    });
  } catch {
    return Response.json(
      {
        configured: true,
        message: "Не удалось связаться с Discogs.",
        release: null,
      },
      { status: 502 },
    );
  }

  if (discogsResponse.status === 429) {
    return Response.json(
      {
        configured: true,
        message: "Discogs временно ограничил число запросов. Подождите минуту.",
        release: null,
      },
      { status: 429 },
    );
  }

  if (discogsResponse.status === 404) {
    return Response.json(
      { configured: true, message: "Издание не найдено.", release: null },
      { status: 404 },
    );
  }

  if (!discogsResponse.ok) {
    return Response.json(
      {
        configured: true,
        message: "Discogs не вернул данные издания.",
        release: null,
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
        release: null,
      },
      { status: 502 },
    );
  }

  const record = asRecord(payload);
  if (!record) {
    return Response.json(
      {
        configured: true,
        message: "Discogs вернул неожиданный ответ.",
        release: null,
      },
      { status: 502 },
    );
  }

  return Response.json({ configured: true, release: mapRelease(record, releaseId) });
}
