import { newestFirst, parseListenInput, readListens, saveListen } from "@/lib/listens";

export async function GET() {
  try {
    const entries = newestFirst(await readListens());
    return Response.json({ entries });
  } catch {
    return Response.json({ message: "Не удалось прочитать дневник." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: "Некорректная запись." }, { status: 400 });
  }

  const parsed = parseListenInput(body);
  if (!parsed.ok) {
    return Response.json({ message: parsed.message }, { status: 400 });
  }

  try {
    const entry = await saveListen(parsed.entry);
    return Response.json({ entry });
  } catch {
    return Response.json({ message: "Не удалось сохранить запись." }, { status: 500 });
  }
}
