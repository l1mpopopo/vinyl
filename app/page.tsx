import SearchPanel from "./search-panel";

export default function Home() {
  const keysConfigured = Boolean(
    process.env.DISCOGS_CONSUMER_KEY?.trim() &&
      process.env.DISCOGS_CONSUMER_SECRET?.trim(),
  );

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-12 sm:px-8 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
        Дневник винила
      </h1>
      <p className="mt-4 max-w-prose text-lg leading-8 text-zinc-600 dark:text-zinc-400">
        Личные заметки о пластинках, которые слушаю дома.
      </p>
      <SearchPanel keysConfigured={keysConfigured} />
    </main>
  );
}
