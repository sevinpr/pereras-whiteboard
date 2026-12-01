"use client";

import { useState } from "react";

export default function LoginForm({ players }: { players: string[] }) {
  const [name, setName] = useState<string | null>(null);
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name) return setError("Pick who you are.");
    setBusy(true);
    setError(null);
    const res = await fetch("/api/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, passcode }),
    });
    if (res.ok) {
      window.location.href = "/";
      return;
    }
    const data = await res.json().catch(() => ({}));
    setError(data.error ?? "Something went wrong.");
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="login-form">
      <div className="who">
        {players.map((p) => (
          <button
            type="button"
            key={p}
            className={`chip-btn ${name === p ? "on" : ""}`}
            onClick={() => setName(p)}
          >
            {p}
          </button>
        ))}
      </div>
      <input
        type="password"
        placeholder="Passcode"
        value={passcode}
        onChange={(e) => setPasscode(e.target.value)}
        autoComplete="current-password"
      />
      <button type="submit" className="big-btn" disabled={busy}>
        {busy ? "…" : "Come in"}
      </button>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
