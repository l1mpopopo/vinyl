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
}: {
  release: ReleaseCardData;
  onBack: () => void;
}) {
  const discogsUrl = release.discogsUrl ?? "https://www.discogs.com/";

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
    </section>
  );
}

export type { ReleaseCardData };
