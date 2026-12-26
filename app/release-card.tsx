"use client";

import { FormEvent, useEffect, useState } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { findCloudListen, saveCloudListen } from "@/lib/cloud-listens";
import { parseListenInput } from "@/lib/listen-entry";

type ReleaseCardData = {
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

type ListenEntry = {
  releaseId: number;
  title: string;
  artist: string;
  date: string;
  rating: number;
  note: string;
};

function todayIsoDate() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function Detail({ label, value }: { label: string; value: string | null }) {
  if (!value) {
    return null;
  }
  return (
    <p className="text-base leading-7 break-words">
      <span className="text-zinc-600 dark:text-zinc-400">{label}: </span>
      {value}
    </p>
  );
}

export default function ReleaseCard({
  release,
  onBack,
  onSaved,
  session,
  supabase,
}: {
  release: ReleaseCardData;
  onBack: () => void;
  onSaved?: () => void;
  session: Session | null;
  supabase: SupabaseClient | null;
}) {
  const discogsUrl = release.discogsUrl ?? "https://www.discogs.com/";
  const [date, setDate] = useState(todayIsoDate);
  const [rating, setRating] = useState("8");
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState<ListenEntry | null>(null);
  const [formMessage, setFormMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadSaved() {
      try {
        const data =
          session && supabase
            ? { entry: await findCloudListen(supabase, release.id) }
            : ((await (await fetch(`/api/listens/${release.id}`)).json()) as {
                entry?: ListenEntry | null;
              });
        if (cancelled || !data.entry) {
          return;
        }
        setSaved(data.entry);
        setDate(data.entry.date);
        setRating(String(data.entry.rating));
        setNote(data.entry.note);
      } catch {
        if (!cancelled) {
          setFormMessage("Не удалось проверить, сохранена ли запись.");
        }
      }
    }
    loadSaved();
    return () => {
      cancelled = true;
    };
  }, [release.id, session, supabase]);

  async function onListen(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ratingNumber = Number(rating);
    if (!Number.isInteger(ratingNumber) || ratingNumber < 1 || ratingNumber > 10) {
      setFormMessage("Оценка должна быть целым числом от 1 до 10.");
      return;
    }
    if (!date) {
      setFormMessage("Укажите дату прослушивания.");
      return;
    }

    setSaving(true);
    setFormMessage("");
    try {
      const payload = {
        releaseId: release.id,
        title: release.title ?? "",
        artist: release.artist ?? "",
        date,
        rating: ratingNumber,
        note,
      };
      let data: { entry?: ListenEntry; message?: string };
      if (session?.user && supabase) {
        const parsed = parseListenInput(payload);
        if (!parsed.ok) {
          setFormMessage(parsed.message);
          return;
        }
        const entry = await saveCloudListen(supabase, session.user.id, parsed.entry);
        data = { entry };
      } else {
        const response = await fetch("/api/listens", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        data = (await response.json()) as { entry?: ListenEntry; message?: string };
        if (!response.ok || !data.entry) {
          setFormMessage(data.message || "Не удалось сохранить запись.");
          return;
        }
      }
      if (!data.entry) {
        setFormMessage(data.message || "Не удалось сохранить запись.");
        return;
      }
      setSaved(data.entry);
      setFormMessage("Запись сохранена.");
      onSaved?.();
    } catch {
      setFormMessage("Не удалось сохранить запись.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mt-8 w-full">
      <button
        type="button"
        onClick={onBack}
        className="mb-6 text-base underline underline-offset-2"
      >
        Назад к поиску
      </button>

      {release.coverUrl ? (
        // Discogs image URLs must be used unchanged, so a plain img is required.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={release.coverUrl}
          alt={release.title ? `Обложка: ${release.title}` : "Обложка издания"}
          className="mb-6 h-auto w-full max-w-sm rounded-lg"
        />
      ) : null}

      {release.title ? (
        <h2 className="text-2xl font-semibold tracking-tight break-words">{release.title}</h2>
      ) : null}
      <div className="mt-4 flex flex-col gap-1">
        <Detail label="Исполнитель" value={release.artist} />
        <Detail label="Год" value={release.year} />
        <Detail label="Формат" value={release.format} />
        <Detail label="Страна" value={release.country} />
        <Detail label="Лейбл" value={release.label} />
        <Detail label="Каталожный номер" value={release.catalogNumber} />
      </div>

      <p className="mt-6 text-base leading-7">
        <a
          href={discogsUrl}
          className="underline underline-offset-2"
          target="_blank"
          rel="noopener"
        >
          Data provided by Discogs.
        </a>
      </p>

      <form onSubmit={onListen} className="mt-8 flex w-full flex-col gap-4">
        <h3 className="text-xl font-semibold">Послушал</h3>
        {saved ? (
          <p className="text-base leading-7 text-zinc-700 dark:text-zinc-300">
            Эта пластинка уже сохранена: {saved.date}, оценка {saved.rating}
            {saved.note ? `, заметка: ${saved.note}` : ""}.
          </p>
        ) : null}
        <label className="flex flex-col gap-2 text-base">
          Дата
          <input
            type="date"
            name="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="min-h-12 rounded-lg border border-zinc-300 bg-white px-4 text-base text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
          />
        </label>
        <label className="flex flex-col gap-2 text-base">
          Оценка от 1 до 10
          <input
            type="number"
            name="rating"
            min={1}
            max={10}
            step={1}
            value={rating}
            onChange={(event) => setRating(event.target.value)}
            className="min-h-12 rounded-lg border border-zinc-300 bg-white px-4 text-base text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
          />
        </label>
        <label className="flex flex-col gap-2 text-base">
          Заметка
          <textarea
            name="note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={4}
            className="rounded-lg border border-zinc-300 bg-white px-4 py-3 text-base text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
          />
        </label>
        <button
          type="submit"
          disabled={saving}
          className="min-h-12 rounded-lg bg-zinc-900 px-5 text-base font-medium text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {saving ? "Сохраняем…" : "Послушал"}
        </button>
        {formMessage ? (
          <p className="text-base leading-7 text-zinc-700 dark:text-zinc-300">{formMessage}</p>
        ) : null}
      </form>
    </section>
  );
}

export type { ReleaseCardData };
