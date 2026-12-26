import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export type ListenEntry = {
  releaseId: number;
  title: string;
  artist: string;
  date: string;
  rating: number;
  note: string;
};

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "listens.json");

function isListenEntry(value: unknown): value is ListenEntry {
  if (!value || typeof value !== "object") {
    return false;
  }
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.releaseId === "number" &&
    typeof entry.title === "string" &&
    typeof entry.artist === "string" &&
    typeof entry.date === "string" &&
    typeof entry.rating === "number" &&
    typeof entry.note === "string"
  );
}

export function newestFirst(entries: ListenEntry[]) {
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => {
      if (a.entry.date !== b.entry.date) {
        return a.entry.date < b.entry.date ? 1 : -1;
      }
      return b.index - a.index;
    })
    .map(({ entry }) => entry);
}

export async function readListens(): Promise<ListenEntry[]> {
  try {
    const raw = await readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter(isListenEntry) : [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }
    throw error;
  }
}

export async function findListen(releaseId: number) {
  const entries = await readListens();
  return entries.find((entry) => entry.releaseId === releaseId) ?? null;
}

export async function saveListen(entry: ListenEntry) {
  const entries = await readListens();
  const next = entries.filter((item) => item.releaseId !== entry.releaseId);
  next.push(entry);
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(DATA_FILE, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  return entry;
}

export function parseListenInput(body: unknown):
  | { ok: true; entry: ListenEntry }
  | { ok: false; message: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, message: "Некорректная запись." };
  }
  const input = body as Record<string, unknown>;
  const releaseId = input.releaseId;
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const artist = typeof input.artist === "string" ? input.artist.trim() : "";
  const date = typeof input.date === "string" ? input.date.trim() : "";
  const note = typeof input.note === "string" ? input.note.trim() : "";
  const rating = input.rating;

  if (typeof releaseId !== "number" || !Number.isInteger(releaseId) || releaseId < 1) {
    return { ok: false, message: "Некорректный номер издания." };
  }
  if (!title) {
    return { ok: false, message: "Нужно название пластинки." };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { ok: false, message: "Укажите дату прослушивания." };
  }
  if (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 10) {
    return { ok: false, message: "Оценка должна быть целым числом от 1 до 10." };
  }

  return {
    ok: true,
    entry: { releaseId, title, artist, date, rating, note },
  };
}
