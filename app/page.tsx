import { Suspense } from "react";
import { supabaseConfigured } from "@/lib/supabase";
import SearchPanel from "./search-panel";

async function DiarySearch({
  searchParams,
}: {
  searchParams: Promise<{ release?: string | string[] }>;
}) {
  const keysConfigured = Boolean(
    process.env.DISCOGS_CONSUMER_KEY?.trim() &&
      process.env.DISCOGS_CONSUMER_SECRET?.trim(),
  );
  const params = await searchParams;
  const releaseParam = Array.isArray(params.release) ? params.release[0] : params.release;
  const initialReleaseId =
    releaseParam && /^[1-9]\d*$/.test(releaseParam) ? Number(releaseParam) : null;

  return (
    <SearchPanel
      keysConfigured={keysConfigured}
      initialReleaseId={initialReleaseId}
      supabaseConfigured={supabaseConfigured()}
    />
  );
}

export default function Home({
  searchParams,
}: {
  searchParams: Promise<{ release?: string | string[] }>;
}) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-12 sm:px-8 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
        Дневник винила
      </h1>
      <p className="mt-4 max-w-prose text-lg leading-8 text-zinc-600 dark:text-zinc-400">
        Личные заметки о пластинках, которые слушаю дома.
      </p>
      <Suspense
        fallback={
          <p className="mt-8 text-base leading-7 text-zinc-700 dark:text-zinc-300">Загружаем…</p>
        }
      >
        <DiarySearch searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
