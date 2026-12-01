import { redirect } from "next/navigation";
import { currentPlayer, players } from "@/lib/auth";
import { getActiveScene, startedScenes } from "@/lib/scenes";
import { listItems } from "@/lib/store";
import Playground from "@/components/Playground";

export const dynamic = "force-dynamic";

export default async function Home() {
  const me = await currentPlayer();
  if (!me) redirect("/login");

  const scene = getActiveScene();
  const items = await listItems(scene.id);

  return (
    <Playground
      sceneId={scene.id}
      me={me}
      players={players()}
      initialItems={items}
      readOnly={false}
      hasArchive={startedScenes().length > 1}
    />
  );
}
