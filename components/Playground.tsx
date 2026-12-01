"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { getItemDef, getKind, getScene } from "@/lib/scenes";
import type { Item } from "@/lib/types";
import { ART } from "./art";
import { SharedDefs } from "./art/types";

const POLL_MS = 4000;
const NOTE_MAX = 140;

type Props = {
  sceneId: string;
  me: string;
  players: string[];
  initialItems: Item[];
  readOnly: boolean;
  hasArchive: boolean;
};

type Pending = Map<string, "upsert" | "delete">;

type Drag = {
  id: string;
  pointerId: number;
  sx: number;
  sy: number;
  ox: number;
  oy: number;
  canDrag: boolean;
  moved: boolean;
};

function seedOf(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Server list wins, except for items we're mid-change on locally. */
function merge(local: Item[], server: Item[], pending: Pending, dragId: string | null) {
  const localById = new Map(local.map((i) => [i.id, i]));
  const seen = new Set<string>();
  const out: Item[] = [];
  for (const s of server) {
    seen.add(s.id);
    const p = pending.get(s.id);
    if (p === "delete") continue;
    out.push(p === "upsert" || s.id === dragId ? (localById.get(s.id) ?? s) : s);
  }
  for (const l of local) if (!seen.has(l.id) && pending.get(l.id) === "upsert") out.push(l);
  return out.sort((a, b) => a.createdAt - b.createdAt);
}

export default function Playground({ sceneId, me, players, initialItems, readOnly, hasArchive }: Props) {
  const scene = getScene(sceneId)!;
  const kind = getKind(scene);
  const art = ART[scene.kind];
  const { Centrepiece } = art;

  const [items, setItems] = useState<Item[]>(initialItems);
  const [selected, setSelected] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [lit, setLit] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);
  const itemsRef = useRef(items);
  const pending = useRef<Pending>(new Map());
  const drag = useRef<Drag | null>(null);
  itemsRef.current = items;

  const api = `/api/scenes/${sceneId}/items`;

  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2800);
  }, []);

  // ---- polling for the other person's changes ----
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch(api, { cache: "no-store" });
        if (res.status === 401) return void (window.location.href = "/login");
        if (!res.ok || !alive) return;
        const { items: server } = (await res.json()) as { items: Item[] };
        if (alive) setItems((prev) => merge(prev, server, pending.current, drag.current?.id ?? null));
      } catch {
        /* offline — try again next tick */
      }
    };
    const timer = window.setInterval(tick, POLL_MS);
    const onVisible = () => !document.hidden && tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [api]);

  // close popover if its item vanished (e.g. removed elsewhere)
  useEffect(() => {
    if (activeId && !items.some((i) => i.id === activeId)) setActiveId(null);
  }, [items, activeId]);

  const relPoint = (clientX: number, clientY: number) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: clamp01((clientX - r.left) / r.width), y: clamp01((clientY - r.top) / r.height), r };
  };

  // ---- create ----
  async function place(type: string, x: number, y: number) {
    const now = Date.now();
    const tmp: Item = { id: `tmp-${now}-${Math.random().toString(36).slice(2)}`, type, x, y, by: me, note: "", createdAt: now, updatedAt: now };
    pending.current.set(tmp.id, "upsert");
    setItems((p) => [...p, tmp]);

    try {
      const res = await fetch(api, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type, x, y }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't add that.");
      setItems((p) => p.map((i) => (i.id === tmp.id ? data.item : i)));
      setActiveId((a) => (a === tmp.id ? data.item.id : a));
    } catch (e) {
      setItems((p) => p.filter((i) => i.id !== tmp.id));
      flash((e as Error).message);
    } finally {
      pending.current.delete(tmp.id);
    }
  }

  // ---- update / delete ----
  async function patch(id: string, body: Partial<Pick<Item, "x" | "y" | "note">>) {
    const before = itemsRef.current.find((i) => i.id === id);
    if (!before) return;
    pending.current.set(id, "upsert");
    setItems((p) => p.map((i) => (i.id === id ? { ...i, ...body } : i)));
    try {
      const res = await fetch(`${api}/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't save that.");
      setItems((p) => p.map((i) => (i.id === id ? data.item : i)));
    } catch (e) {
      setItems((p) => p.map((i) => (i.id === id ? before : i)));
      flash((e as Error).message);
    } finally {
      pending.current.delete(id);
    }
  }

  async function remove(id: string) {
    const before = itemsRef.current;
    pending.current.set(id, "delete");
    setActiveId(null);
    setItems((p) => p.filter((i) => i.id !== id));
    try {
      const res = await fetch(`${api}/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error((await res.json()).error ?? "Couldn't remove that.");
    } catch (e) {
      setItems(before);
      flash((e as Error).message);
    } finally {
      pending.current.delete(id);
    }
  }

  // ---- pointer handling ----
  function onCanvasClick(e: React.MouseEvent) {
    if (activeId) return setActiveId(null);
    if (readOnly) return;
    if (!selected) return flash("Pick something from the box below first.");
    const { x, y } = relPoint(e.clientX, e.clientY);
    place(selected, x, y);
  }

  function onItemPointerDown(e: React.PointerEvent, item: Item) {
    e.stopPropagation();
    const canDrag = !readOnly && item.by === me && !item.id.startsWith("tmp-");
    if (canDrag) e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: item.id, pointerId: e.pointerId, sx: e.clientX, sy: e.clientY, ox: item.x, oy: item.y, canDrag, moved: false };
  }

  function onItemPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || !d.canDrag || d.pointerId !== e.pointerId) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) return;
    d.moved = true;
    const r = canvasRef.current!.getBoundingClientRect();
    const x = clamp01(d.ox + (e.clientX - d.sx) / r.width);
    const y = clamp01(d.oy + (e.clientY - d.sy) / r.height);
    setItems((p) => p.map((i) => (i.id === d.id ? { ...i, x, y } : i)));
  }

  function onItemPointerUp(e: React.PointerEvent, item: Item) {
    e.stopPropagation();
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== item.id) return;
    if (d.moved) {
      const cur = itemsRef.current.find((i) => i.id === item.id);
      if (cur) patch(item.id, { x: cur.x, y: cur.y });
    } else {
      setActiveId((a) => (a === item.id ? null : item.id));
      setNoteDraft(item.note);
    }
  }

  // ---- derived ----
  const counts = players.map((p) => ({ name: p, n: items.filter((i) => i.by === p).length }));
  const active = items.find((i) => i.id === activeId) ?? null;
  const activeDef = active ? getItemDef(scene, active.type) : null;
  const selectedDef = selected ? getItemDef(scene, selected) : null;

  const style = {
    "--bg": art.theme.bg,
    "--panel": art.theme.panel,
    "--accent": art.theme.accent,
    "--accent-ink": art.theme.accentInk,
  } as React.CSSProperties;

  return (
    <div className="page" style={style}>
      <SharedDefs />

      <header className="top">
        <div>
          <h1>{scene.title}</h1>
          <p className="sub">{scene.subtitle}</p>
        </div>
        <div className="counts">
          {counts.map((c) => (
            <span key={c.name} className={`count ${c.name === me ? "me" : ""}`}>
              {c.name} <b>{c.n}</b>
            </span>
          ))}
        </div>
      </header>

      <div className="toolbar">
        <button className="chip-btn" onClick={() => setLit((l) => !l)}>
          {lit ? kind.toggle.on : kind.toggle.off}
        </button>
        <span className="hint">
          {readOnly
            ? "This season is over — view only."
            : selectedDef
              ? `Tap ${kind.hint} to add a ${selectedDef.label.toLowerCase()}.`
              : "Pick something below, then tap to place it. Drag your own things to move them."}
        </span>
      </div>

      <div
        ref={canvasRef}
        className={`canvas ${selected && !readOnly ? "placing" : ""} ${lit ? "lit" : ""}`}
        onClick={onCanvasClick}
      >
        <Centrepiece lit={lit} />

        {items.map((item) => {
          const def = getItemDef(scene, item.type);
          const Art = art.items[item.type];
          if (!def || !Art) return null;
          const mine = item.by === me;
          return (
            <div
              key={item.id}
              className={`item ${mine && !readOnly ? "mine" : ""} ${item.id === activeId ? "active" : ""} ${item.id.startsWith("tmp-") ? "saving" : ""}`}
              style={{ left: `${item.x * 100}%`, top: `${item.y * 100}%`, width: `${def.size}%` }}
              onPointerDown={(e) => onItemPointerDown(e, item)}
              onPointerMove={onItemPointerMove}
              onPointerUp={(e) => onItemPointerUp(e, item)}
              onPointerCancel={() => (drag.current = null)}
              onClick={(e) => e.stopPropagation()}
              title={`${def.label} · ${item.by}`}
            >
              <Art lit={lit} seed={seedOf(item.id)} />
              {item.note && <span className="note-dot" aria-hidden />}
            </div>
          );
        })}

        {active && activeDef && (
          <div
            className="popover"
            style={{
              left: `${Math.min(80, Math.max(20, active.x * 100))}%`,
              ...(active.y > 0.55
                ? { bottom: `calc(${(1 - active.y) * 100}% + 26px)` }
                : { top: `calc(${active.y * 100}% + 26px)` }),
            }}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button className="x" onClick={() => setActiveId(null)} aria-label="Close">
              ×
            </button>
            <p className="pop-title">{activeDef.label}</p>
            <p className="pop-meta">
              added by <b>{active.by === me ? "you" : active.by}</b>
              <br />
              {new Date(active.createdAt).toLocaleString(undefined, {
                day: "numeric",
                month: "short",
                hour: "numeric",
                minute: "2-digit",
              })}
            </p>

            {active.by === me && !readOnly ? (
              <>
                <textarea
                  value={noteDraft}
                  maxLength={NOTE_MAX}
                  placeholder="Leave a little note…"
                  onChange={(e) => setNoteDraft(e.target.value)}
                  rows={2}
                />
                <div className="pop-actions">
                  <button className="chip-btn danger" onClick={() => remove(active.id)}>
                    Remove
                  </button>
                  <button
                    className="chip-btn on"
                    disabled={noteDraft.trim() === active.note}
                    onClick={() => patch(active.id, { note: noteDraft })}
                  >
                    Save note
                  </button>
                </div>
              </>
            ) : (
              active.note && <p className="pop-note">&ldquo;{active.note}&rdquo;</p>
            )}
          </div>
        )}
      </div>

      <nav className="links">
        {hasArchive && <Link href="/archive">Past seasons</Link>}
        <button
          className="link-btn"
          onClick={async () => {
            await fetch("/api/session", { method: "DELETE" });
            window.location.href = "/login";
          }}
        >
          Not {me}? Sign out
        </button>
      </nav>

      {!readOnly && (
        <div className="palette" role="toolbar" aria-label="Decorations">
          {kind.items.map((def) => {
            const Art = art.items[def.type];
            return (
              <button
                key={def.type}
                className={selected === def.type ? "selected" : ""}
                onClick={() => setSelected((s) => (s === def.type ? null : def.type))}
                aria-pressed={selected === def.type}
              >
                <span className="swatch">
                  <Art lit={lit} seed={3} />
                </span>
                <span className="label">{def.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
