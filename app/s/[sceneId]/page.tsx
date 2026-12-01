import { notFound, redirect } from "next/navigation";
import { currentPlayer, players } from "@/lib/auth";
import { getActiveScene, getScene, isStarted } from "@/lib/scenes";
import { listItems } from "@/lib/store";
import Playground from "@/components/Playground";

export const dynamic = "force-dynamic";

export default async function ScenePage({ params }: { params: Promise<{ sceneId: string }> }) {
  const me = await currentPlayer();
  if (!me) redirect("/login");

  const { sceneId } = await params;
  if (getActiveScene().id === sceneId) redirect("/");
  if (!getScene(sceneId) || !isStarted(sceneId)) notFound();

  const items = await listItems(sceneId);
  return (
    <Playground
      sceneId={sceneId}
      me={me}
      players={players()}
      initialItems={items}
      readOnly
      hasArchive
    />
  );
}
