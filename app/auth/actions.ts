"use server";
import { redirect } from "next/navigation";
import { database } from "../../lib/supabase";

export async function authenticate(data: FormData) {
  const lang = data.get("lang") === "en" ? "en" : "vi";
  const method = data.get("method");
  const email = String(data.get("email") ?? "").trim();
  const password = String(data.get("password") ?? "");
  const db = await database();
  if (method === "google") {
    const { data: oauth, error } = await db.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callback(lang) },
    });
    if (error || !oauth.url) redirect("/auth?lang=" + lang + "&status=error");
    redirect(oauth.url);
  }
  if (method === "signup") {
    const { error } = await db.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: callback(lang) },
    });
    redirect("/auth?lang=" + lang + "&status=" + (error ? "error" : "verify"));
  }
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error?.code === "email_not_confirmed") {
    redirect("/auth?lang=" + lang + "&status=verify");
  }
  redirect(
    error ? "/auth?lang=" + lang + "&status=error" : "/workspace?lang=" + lang,
  );
}
function callback(lang: string) {
  return new URL(
    "/auth/callback?lang=" + lang,
    process.env.APP_ORIGIN ?? "http://localhost:3000",
  ).toString();
}
export async function signOut(form: FormData) {
  const db = await database();
  const { error } = await db.auth.signOut();
  if (error) redirect("/workspace?status=logout&lang=" + (form.get("lang") === "en" ? "en" : "vi"));
  redirect("/");
}
export async function saveProfile(data: FormData) {
  const db = await database();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/auth");
  const lang = data.get("lang") === "en" ? "en" : "vi";
  const name = String(data.get("name") ?? "").trim();
  if (!name || name.length > 100)
    redirect("/workspace?lang=" + lang + "&status=error");
  const { error } = await db
    .from("workspaces")
    .upsert({ owner_id: user.id, language: lang, display_name: name });
  redirect("/workspace?lang=" + lang + (error ? "&status=error" : ""));
}
