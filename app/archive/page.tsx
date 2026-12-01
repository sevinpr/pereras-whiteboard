import Link from "next/link";
import { redirect } from "next/navigation";
import { currentPlayer } from "@/lib/auth";
import { getActiveScene, startedScenes } from "@/lib/scenes";
import { countItems } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Archive() {
  if (!(await currentPlayer())) redirect("/login");

  const active = getActiveScene();
  const scenes = startedScenes().reverse();
  const counts = await Promise.all(scenes.map((s) => countItems(s.id)));

  return (
    <main className="simple-page">
      <h1>Our seasons</h1>
      <ul className="season-list">
        {scenes.map((s, i) => (
          <li key={s.id}>
            <Link href={s.id === active.id ? "/" : `/s/${s.id}`}>
              <span className="season-title">{s.title}</span>
              <span className="season-meta">
                {s.subtitle} · {counts[i]} {counts[i] === 1 ? "thing" : "things"} added
                {s.id === active.id ? " · now" : ""}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p>
        <Link href="/">← Back to now</Link>
      </p>
    </main>
  );
}
