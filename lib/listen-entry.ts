export type ListenEntry = {
  releaseId: number;
  title: string;
  artist: string;
  date: string;
  rating: number;
  note: string;
};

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
