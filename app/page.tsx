import HomeContent from "./home-content";
import { database } from "../lib/supabase";

export default async function Home() {
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  return <HomeContent signedIn={Boolean(user)} />;
}
