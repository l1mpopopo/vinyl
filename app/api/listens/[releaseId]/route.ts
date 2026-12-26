import { findListen } from "@/lib/listens";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ releaseId: string }> },
) {
  const { releaseId } = await params;
  if (!/^[1-9]\d*$/.test(releaseId)) {
    return Response.json({ message: "Некорректный номер издания." }, { status: 400 });
  }

  try {
    const entry = await findListen(Number(releaseId));
    return Response.json({ entry });
  } catch {
    return Response.json({ message: "Не удалось прочитать запись." }, { status: 500 });
  }
}
