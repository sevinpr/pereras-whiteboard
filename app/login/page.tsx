import { redirect } from "next/navigation";
import { currentPlayer, players } from "@/lib/auth";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function Login() {
  if (await currentPlayer()) redirect("/");
  return (
    <main className="simple-page login">
      <h1>Pereras Whiteboard</h1>
      <p className="lede">Who&rsquo;s here?</p>
      <LoginForm players={players()} />
    </main>
  );
}
