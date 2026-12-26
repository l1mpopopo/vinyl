"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { copyLocalListensToCloud } from "@/lib/cloud-listens";
import type { ListenEntry } from "@/lib/listen-entry";
import { createBrowserSupabase } from "@/lib/supabase";

export default function AuthPanel({
  configured,
  onSessionChange,
  onCloudChange,
}: {
  configured: boolean;
  onSessionChange: (session: Session | null, client: SupabaseClient | null) => void;
  onCloudChange?: () => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [message, setMessage] = useState(
    configured ? "" : "Облачные ключи не заданы.",
  );
  const [pending, setPending] = useState(false);
  const onSessionChangeRef = useRef(onSessionChange);
  const onCloudChangeRef = useRef(onCloudChange);

  useEffect(() => {
    onSessionChangeRef.current = onSessionChange;
    onCloudChangeRef.current = onCloudChange;
  }, [onCloudChange, onSessionChange]);

  async function copyLocalAfterLogin(client: SupabaseClient, userId: string) {
    const response = await fetch("/api/listens");
    const payload = (await response.json()) as { entries?: ListenEntry[] };
    const entries = payload.entries ?? [];
    await copyLocalListensToCloud(client, userId, entries);
    return entries.length;
  }

  useEffect(() => {
    if (!configured) {
      onSessionChangeRef.current(null, null);
      return;
    }
    const client = createBrowserSupabase();
    if (!client) {
      onSessionChangeRef.current(null, null);
      return;
    }
    const supabaseClient = client;
    let cancelled = false;

    async function applySession(nextSession: Session | null) {
      if (cancelled) {
        return;
      }
      setSession(nextSession);
      onSessionChangeRef.current(nextSession, nextSession ? supabaseClient : null);
      if (!nextSession?.user) {
        return;
      }
      try {
        await copyLocalAfterLogin(supabaseClient, nextSession.user.id);
        if (!cancelled) {
          onCloudChangeRef.current?.();
        }
      } catch {
        if (!cancelled) {
          setMessage("Не удалось скопировать локальные записи в облако.");
        }
      }
    }

    supabaseClient.auth.getSession().then(({ data }) => {
      void applySession(data.session);
    });
    const { data } = supabaseClient.auth.onAuthStateChange((_event, nextSession) => {
      void applySession(nextSession);
    });
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, [configured]);

  async function submit(mode: "login" | "signup", event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!configured) {
      setMessage("Облачные ключи не заданы.");
      return;
    }
    const client = createBrowserSupabase();
    if (!client) {
      setMessage("Облачные ключи не заданы.");
      return;
    }
    setPending(true);
    setMessage("");
    try {
      const result =
        mode === "login"
          ? await client.auth.signInWithPassword({ email, password })
          : await client.auth.signUp({ email, password });
      if (result.error) {
        setMessage(result.error.message);
        return;
      }
      const nextSession = result.data.session;
      if (nextSession?.user) {
        const copied = await copyLocalAfterLogin(client, nextSession.user.id);
        onCloudChange?.();
        setMessage(
          copied > 0
            ? "Вход выполнен. Локальные записи скопированы в облако."
            : "Вход выполнен.",
        );
      } else if (mode === "signup") {
        setMessage("Аккаунт создан. Если нужно, подтвердите почту и войдите.");
      }
    } catch {
      setMessage("Не удалось выполнить вход.");
    } finally {
      setPending(false);
    }
  }

  async function logout() {
    const client = createBrowserSupabase();
    if (!client) {
      return;
    }
    await client.auth.signOut();
    setMessage("Вы вышли из аккаунта.");
  }

  return (
    <section className="mt-8 w-full rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <h2 className="text-xl font-semibold">Вход</h2>
      {!configured ? (
        <p className="mt-3 text-base leading-7 text-zinc-700 dark:text-zinc-300">
          Облачные ключи не заданы.
        </p>
      ) : null}
      {session ? (
        <div className="mt-3 flex flex-col gap-3">
          <p className="text-base leading-7">Вы вошли как {session.user.email}.</p>
          <button
            type="button"
            onClick={() => void logout()}
            className="min-h-12 rounded-lg border border-zinc-300 px-5 text-base dark:border-zinc-700"
          >
            Выйти
          </button>
        </div>
      ) : (
        <form className="mt-4 flex flex-col gap-3" onSubmit={(event) => void submit("login", event)}>
          <label className="flex flex-col gap-2 text-base">
            Почта
            <input
              type="email"
              name="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              disabled={!configured || pending}
              className="min-h-12 rounded-lg border border-zinc-300 bg-white px-4 text-base text-zinc-900 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
            />
          </label>
          <label className="flex flex-col gap-2 text-base">
            Пароль
            <input
              type="password"
              name="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              disabled={!configured || pending}
              className="min-h-12 rounded-lg border border-zinc-300 bg-white px-4 text-base text-zinc-900 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
            />
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="submit"
              disabled={!configured || pending}
              className="min-h-12 rounded-lg bg-zinc-900 px-5 text-base font-medium text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
            >
              Войти
            </button>
            <button
              type="button"
              disabled={!configured || pending}
              onClick={(event) => {
                const form = event.currentTarget.form;
                if (form) {
                  void submit("signup", {
                    preventDefault() {},
                    currentTarget: form,
                  } as FormEvent<HTMLFormElement>);
                }
              }}
              className="min-h-12 rounded-lg border border-zinc-300 px-5 text-base disabled:opacity-60 dark:border-zinc-700"
            >
              Создать аккаунт
            </button>
          </div>
        </form>
      )}
      {message && configured ? (
        <p className="mt-3 text-base leading-7 text-zinc-700 dark:text-zinc-300">{message}</p>
      ) : null}
    </section>
  );
}
