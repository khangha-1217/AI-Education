"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdmin } from "../../../lib/publications";
import { database } from "../../../lib/supabase";

export async function savePublication(form: FormData) {
  if (!(await isAdmin())) redirect("/library");
  const db = await database();
  const id = String(form.get("id") || "");
  const title = String(form.get("title") || "").trim();
  const body = String(form.get("body") || "").trim();
  const kind = form.get("kind") === "guide" ? "guide" : "resource";
  const language = form.get("language") === "en" ? "en" : "vi";
  const published = form.get("published") === "on";
  const file = form.get("file");
  if (!title || title.length > 160) redirect("/library/admin?status=invalid");
  if (
    file instanceof File &&
    file.size > 0 &&
    (kind !== "resource" || file.size > 10_485_760)
  )
    redirect("/library/admin?status=invalid");

  let current: { file_path: string | null; file_name: string | null } | null =
    null;
  if (id) {
    const { data } = await db
      .from("publications")
      .select("file_path,file_name")
      .eq("id", id)
      .maybeSingle();
    if (!data) redirect("/library/admin?status=missing");
    current = data;
  }
  let filePath = kind === "resource" ? (current?.file_path ?? null) : null;
  let fileName = kind === "resource" ? (current?.file_name ?? null) : null;
  if (file instanceof File && file.size > 0) {
    const path = randomUUID();
    const { error } = await db.storage
      .from("publications")
      .upload(path, file, {
        contentType: file.type || "application/octet-stream",
      });
    if (error) redirect("/library/admin?status=error");
    filePath = path;
    fileName = file.name;
  }
  const values = {
    title,
    body,
    kind,
    language,
    published,
    file_path: filePath,
    file_name: fileName,
    updated_at: new Date().toISOString(),
  };
  const removeStorageFile = (path: string | null | undefined) =>
    path ? db.storage.from("publications").remove([path]) : Promise.resolve();

  const result = id
    ? await db.from("publications").update(values).eq("id", id)
    : await db.from("publications").insert(values);
  if (result.error) {
    if (filePath && filePath !== current?.file_path)
      await removeStorageFile(filePath);
    redirect("/library/admin?status=error");
  }
  if (current?.file_path && current.file_path !== filePath) {
    await removeStorageFile(current.file_path);
  }
  revalidatePath("/library");
  if (id) revalidatePath("/library/" + id);
  redirect("/library/admin?status=saved");
}

export async function unpublishPublication(form: FormData) {
  if (!(await isAdmin())) redirect("/library");
  const id = String(form.get("id") || "");
  const db = await database();
  const { error } = await db
    .from("publications")
    .update({ published: false })
    .eq("id", id);
  if (error) redirect("/library/admin?status=error");
  revalidatePath("/library");
  revalidatePath("/library/" + id);
  redirect("/library/admin?status=unpublished");
}
