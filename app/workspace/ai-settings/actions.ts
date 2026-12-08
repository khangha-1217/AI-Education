"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { database } from "../../../lib/supabase";
import { encryptCredential, providers, type AIProvider } from "../../../lib/ai-credentials";
import { listProviderModels, ProviderError } from "../../../lib/ai-providers";

function isProvider(value: string): value is AIProvider {
  return providers.some(provider => provider === value);
}

export type CredentialState = { error: "invalid" | "provider" | "configuration" | "save" | null; saved: boolean };

export async function loadModels(provider: string, apiKey: string): Promise<{ models: string[]; error: CredentialState["error"] }> {
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { models: [], error: "invalid" };
  if (!isProvider(provider) || !apiKey || apiKey.length > 8192) return { models: [], error: "invalid" };
  try { return { models: await listProviderModels(provider, apiKey), error: null }; }
  catch (error) { return { models: [], error: error instanceof ProviderError && error.code === "configuration" ? "configuration" : "provider" }; }
}

export async function saveCredential(_previous: CredentialState, form: FormData): Promise<CredentialState> {
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/auth");
  const provider = String(form.get("provider") ?? "");
  const model = String(form.get("model") ?? "").trim();
  const apiKey = String(form.get("api_key") ?? "").trim();
  if (!isProvider(provider) || !model || model.length > 160 || !apiKey || apiKey.length > 8192)
    return { error: "invalid", saved: false };
  try {
    const available = await listProviderModels(provider, apiKey);
    if (!available.includes(model)) return { error: "invalid", saved: false };
    let encrypted: string;
    try { encrypted = encryptCredential(user.id, provider, apiKey); }
    catch { return { error: "configuration", saved: false }; }
    const { error } = await db.rpc("save_ai_credential", {
      p_provider: provider, p_model: model, p_encrypted_key: encrypted,
    });
    if (error) return { error: "save", saved: false };
  } catch (error) {
    return { error: error instanceof ProviderError && error.code === "configuration" ? "configuration" : "provider", saved: false };
  }
  revalidatePath("/workspace/ai-settings");
  return { error: null, saved: true };
}

export async function deleteCredential(form: FormData) {
  const lang = form.get("lang") === "en" ? "en" : "vi";
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${lang}`);
  const provider = String(form.get("provider") ?? "");
  if (!isProvider(provider)) redirect(`/workspace/ai-settings?lang=${lang}&status=error`);
  const { error } = await db.from("ai_credentials").delete().eq("owner_id", user.id).eq("provider", provider);
  if (error) redirect(`/workspace/ai-settings?lang=${lang}&status=error`);
  revalidatePath("/workspace/ai-settings");
  redirect(`/workspace/ai-settings?lang=${lang}&status=deleted`);
}
