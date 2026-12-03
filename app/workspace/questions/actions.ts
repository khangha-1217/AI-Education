"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { database } from "../../../lib/supabase";
import { parseQuestion } from "../../../lib/questions";

export type SaveState = { error: "invalid" | "missing" | "save" | null };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function saveQuestion(
  _previous: SaveState,
  form: FormData,
): Promise<SaveState> {
  const lang = form.get("lang") === "en" ? "en" : "vi";
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);

  const input = parseQuestion(form);
  if (!input) return { error: "invalid" };
  const id = String(form.get("id") ?? "");
  if (id && !uuid.test(id)) return { error: "missing" };

  const result = id
    ? await db.from("question_bank")
        .update({ ...input, updated_at: new Date().toISOString() })
        .eq("id", id).eq("owner_id", user.id).select("id").maybeSingle()
    : await db.from("question_bank")
        .insert({ ...input, owner_id: user.id }).select("id").single();
  if (result.error) return { error: "save" };
  if (!result.data) return { error: "missing" };

  revalidatePath("/workspace/questions");
  redirect(`/workspace/questions?id=${result.data.id}&lang=${lang}&status=saved`);
}

export async function deleteQuestion(form: FormData) {
  const lang = form.get("lang") === "en" ? "en" : "vi";
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);
  const id = String(form.get("id") ?? "");
  if (!uuid.test(id)) redirect(`/workspace/questions?lang=${lang}&status=missing`);

  const { data, error } = await db.from("question_bank")
    .delete().eq("id", id).eq("owner_id", user.id).select("id").maybeSingle();
  if (error) redirect(`/workspace/questions?lang=${lang}&status=error`);
  if (!data) redirect(`/workspace/questions?lang=${lang}&status=missing`);
  revalidatePath("/workspace/questions");
  redirect(`/workspace/questions?lang=${lang}&status=deleted`);
}
