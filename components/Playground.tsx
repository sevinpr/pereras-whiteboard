"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { getItemDef, getKind, getScene } from "@/lib/scenes";
import type { Item, Surface, Vec3 } from "@/lib/types";
import { ICONS } from "./icons";
import { SharedDefs } from "./icons/types";

// WebGL can't render on the server.
const Scene = dynamic(() => import("./three/Scene"), {
  ssr: false,
  loading: () => <div className="scene-loading">Setting up the tree…</div>,
});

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
  const icons = ICONS[scene.kind];

  const [items, setItems] = useState<Item[]>(initialItems);
  const [selected, setSelected] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [lit, setLit] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const itemsRef = useRef(items);
  itemsRef.current = items;
  const pending = useRef<Pending>(new Map());
  const draggingId = useRef<string | null>(null);

  const api = `/api/scenes/${sceneId}/items`;

  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2600);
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
        if (alive) setItems((prev) => merge(prev, server, pending.current, draggingId.current));
      } catch {
        /* offline — next tick */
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

  useEffect(() => {
    if (activeId && !items.some((i) => i.id === activeId)) setActiveId(null);
  }, [items, activeId]);

  // ---- create / update / delete (optimistic) ----
  async function place(type: string, pos: Vec3, surface: Surface) {
    setActiveId(null);
    const now = Date.now();
    const tmp: Item = {
      id: `tmp-${now}-${Math.random().toString(36).slice(2)}`,
      type,
      pos,
      surface,
      by: me,
      note: "",
      createdAt: now,
      updatedAt: now,
    };
    pending.current.set(tmp.id, "upsert");
    setItems((p) => [...p, tmp]);
    try {
      const res = await fetch(api, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type, pos, surface }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't add that.");
      setItems((p) => p.map((i) => (i.id === tmp.id ? data.item : i)));
    } catch (e) {
      setItems((p) => p.filter((i) => i.id !== tmp.id));
      flash((e as Error).message);
    } finally {
      pending.current.delete(tmp.id);
    }
  }

  async function patch(id: string, body: { pos?: Vec3; surface?: Surface; note?: string }, before?: Item) {
    const prev = before ?? itemsRef.current.find((i) => i.id === id);
    if (!prev) return;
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
      setItems((p) => p.map((i) => (i.id === id ? prev : i)));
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

  // ---- drag (positions stream from the scene; saved on release) ----
  const dragStart = useRef<Item | null>(null);

  function onDragMove(id: string, pos: Vec3, surface: Surface) {
    if (draggingId.current !== id) {
      draggingId.current = id;
      dragStart.current = itemsRef.current.find((i) => i.id === id) ?? null;
      setActiveId(null);
    }
    setItems((p) => p.map((i) => (i.id === id ? { ...i, pos, surface } : i)));
  }

  function onDragEnd(id: string) {
    const cur = itemsRef.current.find((i) => i.id === id);
    const start = dragStart.current ?? undefined;
    draggingId.current = null;
    dragStart.current = null;
    if (cur) patch(id, { pos: cur.pos, surface: cur.surface }, start);
  }

  function onTapItem(id: string) {
    if (activeId === id) return setActiveId(null);
    setNoteDraft(itemsRef.current.find((i) => i.id === id)?.note ?? "");
    setActiveId(id);
  }

  // ---- derived ----
  const counts = players.map((p) => ({ name: p, n: items.filter((i) => i.by === p).length }));
  const active = items.find((i) => i.id === activeId) ?? null;
  const activeDef = active ? getItemDef(scene, active.type) : null;
  const selectedDef = selected ? getItemDef(scene, selected) : null;

  const popover =
    active && activeDef ? (
      <div className="popover">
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
    ) : null;

  const style = {
    "--bg": icons.theme.bg,
    "--panel": icons.theme.panel,
    "--accent": icons.theme.accent,
    "--accent-ink": icons.theme.accentInk,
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
            ? "This season is over, so it's view only. Drag to look around."
            : selectedDef
              ? `Tap ${selectedDef.surfaces.includes("tree") ? "the tree" : "the snow"} to add a ${selectedDef.label.toLowerCase()}.`
              : "Drag to spin the tree. Pick a decoration below, then tap to place it."}
        </span>
      </div>

      <div className="canvas">
        <Scene
          items={items}
          defs={kind.items}
          me={me}
          readOnly={readOnly}
          selected={selected}
          lit={lit}
          activeId={activeId}
          popover={popover}
          onPlace={place}
          onTapItem={onTapItem}
          onDragMove={onDragMove}
          onDragEnd={onDragEnd}
          onEmptyTap={() => setActiveId(null)}
          onSurfaceTap={() => {
            if (activeId) setActiveId(null);
            else if (!readOnly) flash("Pick a decoration from the box below first.");
          }}
          onBadSpot={flash}
        />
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
            const Icon = icons.items[def.type];
            return (
              <button
                key={def.type}
                className={selected === def.type ? "selected" : ""}
                onClick={() => setSelected((s) => (s === def.type ? null : def.type))}
                aria-pressed={selected === def.type}
              >
                <span className="swatch">
                  <Icon lit={lit} seed={3} />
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
