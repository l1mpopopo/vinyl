"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { readCloudListens } from "@/lib/cloud-listens";
import AuthPanel from "./auth-panel";
import ReleaseCard, { type ReleaseCardData } from "./release-card";

type SearchResult = {
  id: number;
  title: string;
  artist: string | null;
  year: string | null;
  discogsUrl: string | null;
};

type SearchResponse = {
  configured: boolean;
  message?: string;
  results: SearchResult[];
};

type ReleaseResponse = {
  configured: boolean;
  message?: string;
  release: ReleaseCardData | null;
};

type ListenEntry = {
  releaseId: number;
  title: string;
  artist: string;
  date: string;
  rating: number;
  note: string;
};

export default function SearchPanel({
  keysConfigured,
  initialReleaseId,
  supabaseConfigured,
}: {
  keysConfigured: boolean;
  initialReleaseId: number | null;
  supabaseConfigured: boolean;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [message, setMessage] = useState(
    keysConfigured ? "" : "Ключ Discogs ещё не задан.",
  );
  const [pending, setPending] = useState(false);
  const [release, setRelease] = useState<ReleaseCardData | null>(null);
  const [releasePending, setReleasePending] = useState(Boolean(initialReleaseId));
  const [listens, setListens] = useState<ListenEntry[]>([]);
  const [listensLoaded, setListensLoaded] = useState(false);
  const [listensError, setListensError] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [supabase, setSupabase] = useState<SupabaseClient | null>(null);

  const handleSessionChange = useCallback(
    (nextSession: Session | null, client: SupabaseClient | null) => {
      setSession(nextSession);
      setSupabase(client);
    },
    [],
  );

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formQuery = String(new FormData(event.currentTarget).get("q") ?? "");
    const trimmed = (formQuery || query).trim();
    setQuery(trimmed);
    setRelease(null);
    if (!trimmed) {
      setResults([]);
      setMessage("Введите название или исполнителя.");
      return;
    }

    setPending(true);
    setMessage("");
    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
      const data = (await response.json()) as SearchResponse;
      setResults(Array.isArray(data.results) ? data.results : []);
      if (!data.configured) {
        setMessage(data.message || "Ключ Discogs ещё не задан.");
        return;
      }
      if (!response.ok) {
        setMessage(data.message || "Поиск не удался.");
        return;
      }
      if ((data.results ?? []).length === 0) {
        setMessage("Ничего не найдено.");
      }
    } catch {
      setResults([]);
      setMessage("Не удалось выполнить поиск.");
    } finally {
      setPending(false);
    }
  }

  async function openRelease(releaseId: number) {
    setReleasePending(true);
    setMessage("");
    try {
      const response = await fetch(`/api/releases/${releaseId}`);
      const data = (await response.json()) as ReleaseResponse;
      if (!data.configured) {
        setMessage(data.message || "Ключ Discogs ещё не задан.");
        return;
      }
      if (!response.ok || !data.release) {
        setMessage(data.message || "Не удалось открыть издание.");
        return;
      }
      setRelease(data.release);
      const url = new URL(window.location.href);
      url.searchParams.set("release", String(releaseId));
      window.history.replaceState(null, "", url);
    } catch {
      setMessage("Не удалось открыть издание.");
    } finally {
      setReleasePending(false);
    }
  }

  function closeRelease() {
    setRelease(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("release");
    window.history.replaceState(null, "", url);
  }

  const loadListens = useCallback(async () => {
    try {
      if (session && supabase) {
        setListens(await readCloudListens(supabase));
      } else {
        const response = await fetch("/api/listens");
        const data = (await response.json()) as { entries?: ListenEntry[] };
        setListens(Array.isArray(data.entries) ? data.entries : []);
      }
      setListensError("");
    } catch {
      setListens([]);
      setListensError(
        session && supabase
          ? "Не удалось прочитать облачный дневник."
          : "Не удалось прочитать дневник.",
      );
    } finally {
      setListensLoaded(true);
    }
  }, [session, supabase]);

  const handleCloudChange = useCallback(() => {
    void loadListens();
  }, [loadListens]);

  useEffect(() => {
    let cancelled = false;
    async function loadInitialListens() {
      try {
        if (session && supabase) {
          const entries = await readCloudListens(supabase);
          if (!cancelled) {
            setListens(entries);
            setListensError("");
          }
        } else {
          const response = await fetch("/api/listens");
          const data = (await response.json()) as { entries?: ListenEntry[] };
          if (!cancelled) {
            setListens(Array.isArray(data.entries) ? data.entries : []);
            setListensError("");
          }
        }
      } catch {
        if (!cancelled) {
          setListens([]);
          setListensError(
            session && supabase
              ? "Не удалось прочитать облачный дневник."
              : "Не удалось прочитать дневник.",
          );
        }
      } finally {
        if (!cancelled) {
          setListensLoaded(true);
        }
      }
    }
    void loadInitialListens();
    return () => {
      cancelled = true;
    };
  }, [session, supabase]);

  useEffect(() => {
    if (!initialReleaseId) {
      return;
    }
    let cancelled = false;
    async function loadInitialRelease() {
      try {
        const response = await fetch(`/api/releases/${initialReleaseId}`);
        const data = (await response.json()) as ReleaseResponse;
        if (cancelled) {
          return;
        }
        if (!data.configured) {
          setMessage(data.message || "Ключ Discogs ещё не задан.");
          return;
        }
        if (!response.ok || !data.release) {
          setMessage(data.message || "Не удалось открыть издание.");
          return;
        }
        setRelease(data.release);
      } catch {
        if (!cancelled) {
          setMessage("Не удалось открыть издание.");
        }
      } finally {
        if (!cancelled) {
          setReleasePending(false);
        }
      }
    }
    void loadInitialRelease();
    return () => {
      cancelled = true;
    };
  }, [initialReleaseId]);

  return (
    <section className="mt-8 w-full">
      <AuthPanel
        configured={supabaseConfigured}
        onSessionChange={handleSessionChange}
        onCloudChange={handleCloudChange}
      />

      {!keysConfigured ? (
        <p className="mb-4 mt-4 text-base leading-7 text-zinc-700 dark:text-zinc-300">
          Ключ Discogs ещё не задан.
        </p>
      ) : null}

      <form onSubmit={onSubmit} className="flex w-full flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="vinyl-search">
          Поиск пластинки
        </label>
        <input
          id="vinyl-search"
          name="q"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Название или исполнитель"
          autoComplete="off"
          className="min-h-12 w-full rounded-lg border border-zinc-300 bg-white px-4 text-base text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
        />
        <button
          type="submit"
          disabled={pending}
          className="min-h-12 shrink-0 rounded-lg bg-zinc-900 px-5 text-base font-medium text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {pending ? "Ищем…" : "Найти"}
        </button>
      </form>

      {message && keysConfigured ? (
        <p className="mt-4 text-base leading-7 text-zinc-700 dark:text-zinc-300">{message}</p>
      ) : null}

      {releasePending ? (
        <p className="mt-4 text-base leading-7 text-zinc-700 dark:text-zinc-300">
          Открываем издание…
        </p>
      ) : null}

      {release ? (
        <ReleaseCard
          release={release}
          onBack={closeRelease}
          onSaved={() => void loadListens()}
          session={session}
          supabase={supabase}
        />
      ) : results.length > 0 ? (
        <ul className="mt-6 flex w-full flex-col gap-4">
          {results.map((result) => (
            <li
              key={result.id}
              className="w-full border-b border-zinc-200 pb-4 last:border-b-0 dark:border-zinc-800"
            >
              <button
                type="button"
                onClick={() => openRelease(result.id)}
                className="w-full text-left"
              >
                <p className="text-lg font-medium leading-7 break-words">{result.title}</p>
                {result.artist ? (
                  <p className="mt-1 text-base leading-7 break-words text-zinc-700 dark:text-zinc-300">
                    {result.artist}
                  </p>
                ) : null}
                {result.year ? (
                  <p className="text-base leading-7 text-zinc-600 dark:text-zinc-400">{result.year}</p>
                ) : null}
              </button>
              {result.discogsUrl ? (
                <p className="mt-2 text-base leading-7">
                  <a
                    href={result.discogsUrl}
                    className="underline underline-offset-2"
                    target="_blank"
                    rel="noopener"
                  >
                    Data provided by Discogs.
                  </a>
                </p>
              ) : (
                <p className="mt-2 text-base leading-7">
                  <a
                    href="https://www.discogs.com/"
                    className="underline underline-offset-2"
                    target="_blank"
                    rel="noopener"
                  >
                    Data provided by Discogs.
                  </a>
                </p>
              )}
            </li>
          ))}
        </ul>
      ) : null}

      {!release && listensLoaded ? (
        <section className="mt-10 w-full">
          <h2 className="text-xl font-semibold">Дневник</h2>
          {listensError ? (
            <p className="mt-3 text-base leading-7 text-zinc-700 dark:text-zinc-300">
              {listensError}
            </p>
          ) : listens.length === 0 ? (
            <p className="mt-3 text-base leading-7 text-zinc-700 dark:text-zinc-300">
              Пока нет сохранённых прослушиваний.
            </p>
          ) : (
            <ul className="mt-4 flex w-full flex-col gap-4">
              {listens.map((entry) => (
                <li
                  key={`${entry.releaseId}-${entry.date}-${entry.rating}`}
                  className="w-full border-b border-zinc-200 pb-4 last:border-b-0 dark:border-zinc-800"
                >
                  <button
                    type="button"
                    onClick={() => openRelease(entry.releaseId)}
                    className="w-full text-left"
                  >
                    <p className="text-lg font-medium leading-7 break-words">{entry.title}</p>
                    {entry.artist ? (
                      <p className="mt-1 text-base leading-7 break-words text-zinc-700 dark:text-zinc-300">
                        {entry.artist}
                      </p>
                    ) : null}
                    <p className="text-base leading-7 text-zinc-600 dark:text-zinc-400">
                      {entry.date}, оценка {entry.rating}
                    </p>
                    {entry.note ? (
                      <p className="mt-1 text-base leading-7 break-words">{entry.note}</p>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {!release ? (
        <p className="mt-8 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Это приложение не связано с Discogs, не спонсируется и не одобрено Discogs.{" "}
          <a
            href="https://www.discogs.com/"
            className="underline underline-offset-2"
            target="_blank"
            rel="noopener"
          >
            Data provided by Discogs.
          </a>
        </p>
      ) : (
        <p className="mt-8 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Это приложение не связано с Discogs, не спонсируется и не одобрено Discogs.
        </p>
      )}
    </section>
  );
}
