import { database } from "./supabase";

export type Publication = {
  id: string;
  kind: "resource" | "guide";
  language: "vi" | "en";
  title: string;
  body: string;
  file_name: string | null;
  file_path: string | null;
  published: boolean;
};

export async function isAdmin() {
  const db = await database();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return false;
  const { data } = await db
    .from("site_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();
  return !!data;
}
