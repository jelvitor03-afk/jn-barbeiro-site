"use client";

import { LockKeyhole, Loader2 } from "lucide-react";
import { FormEvent, useState } from "react";

export function AdminLoginForm() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");

    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const payload = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(payload.error ?? "Não foi possível iniciar sessão.");
      }

      window.location.href = "/admin";
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Erro inesperado.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-ink px-5 py-10 text-bone">
      <form onSubmit={handleSubmit} className="glass-panel w-full max-w-md rounded-lg p-6">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-md bg-copper text-ink">
            <LockKeyhole className="size-5" aria-hidden />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-copper">Painel JN</p>
            <h1 className="text-2xl font-bold text-white">Entrar no admin</h1>
          </div>
        </div>

        <label className="mt-6 grid gap-2 text-sm text-white/76">
          Senha do painel
          <input
            className="field px-4 py-3"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="ADMIN_PASSWORD"
            required
          />
        </label>

        {error ? <p className="mt-4 rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-100">{error}</p> : null}

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-copper px-5 py-3 text-sm font-bold text-ink transition hover:bg-[#B8ADFF] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <LockKeyhole className="size-4" aria-hidden />}
          Entrar
        </button>
      </form>
    </main>
  );
}
