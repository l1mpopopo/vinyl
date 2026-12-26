import type { SupabaseClient } from "@supabase/supabase-js";
import type { ListenEntry } from "@/lib/listen-entry";

type CloudListenRow = {
  release_id: number;
  title: string;
  artist: string;
  date: string;
  rating: number;
  note: string;
};

function fromRow(row: CloudListenRow): ListenEntry {
  return {
    releaseId: row.release_id,
    title: row.title,
    artist: row.artist,
    date: row.date,
    rating: row.rating,
    note: row.note,
  };
}

function toRow(entry: ListenEntry, userId: string) {
  return {
    user_id: userId,
    release_id: entry.releaseId,
    title: entry.title,
    artist: entry.artist,
    date: entry.date,
    rating: entry.rating,
    note: entry.note,
  };
}

export async function readCloudListens(client: SupabaseClient) {
  const { data, error } = await client
    .from("listens")
    .select("release_id, title, artist, date, rating, note")
    .order("date", { ascending: false });
  if (error) {
    throw error;
  }
  return ((data ?? []) as CloudListenRow[]).map(fromRow);
}

export async function findCloudListen(client: SupabaseClient, releaseId: number) {
  const { data, error } = await client
    .from("listens")
    .select("release_id, title, artist, date, rating, note")
    .eq("release_id", releaseId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data ? fromRow(data as CloudListenRow) : null;
}

export async function saveCloudListen(
  client: SupabaseClient,
  userId: string,
  entry: ListenEntry,
) {
  const { error } = await client.from("listens").upsert(toRow(entry, userId), {
    onConflict: "user_id,release_id",
  });
  if (error) {
    throw error;
  }
  return entry;
}

export async function copyLocalListensToCloud(
  client: SupabaseClient,
  userId: string,
  entries: ListenEntry[],
) {
  if (entries.length === 0) {
    return;
  }
  const { error } = await client.from("listens").upsert(
    entries.map((entry) => toRow(entry, userId)),
    { onConflict: "user_id,release_id" },
  );
  if (error) {
    throw error;
  }
}
