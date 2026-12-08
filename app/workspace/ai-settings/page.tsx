import { message } from "../../../lib/i18n";
import Link from "next/link";
import { redirect } from "next/navigation";
import { database } from "../../../lib/supabase";
import { providers } from "../../../lib/ai-credentials";
import { deleteCredential } from "./actions";
import { CredentialForm } from "./credential-form";
import actions from "../../ui/actions.module.css";
import notices from "../../ui/notices.module.css";
import surfaces from "../../ui/surfaces.module.css";
import styles from "./settings.module.css";

export default async function AISettingsPage({ searchParams }: {
  searchParams: Promise<{ lang?: string; status?: string }>;
}) {
  const params = await searchParams;
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${params.lang === "en" ? "en" : "vi"}`);
  const { data: profile, error: profileError } = await db.from("workspaces")
    .select("language").eq("owner_id", user.id).maybeSingle();
  if (profileError) throw profileError;
  if (!profile) redirect("/workspace");
  const en = (params.lang ?? profile.language) === "en";
  const lang = en ? "en" : "vi";
  const { data, error } = await db.from("ai_credentials")
    .select("provider,model,updated_at").eq("owner_id", user.id).order("provider");
  if (error) throw error;
  const configured = data ?? [];
  return <main className={styles.main} lang={lang}><div className={styles.content}>
    <div className={styles.bar}>
      <Link className={actions.text} href={`/workspace?lang=${lang}`}>{message(en ? "en" : "vi", "workspace.ai-settings.page.workspace")}</Link>
      <Link className={actions.text} href={`/workspace/ai-settings?lang=${en ? "vi" : "en"}`}>{message(en ? "en" : "vi", "workspace.ai-settings.page.switch_language")}</Link>
    </div>
    <h1 className={styles.title}>{message(en ? "en" : "vi", "workspace.ai-settings.page.ai_providers")}</h1>
    <p>{message(en ? "en" : "vi", "workspace.ai-settings.page.add_your_own_api_key_the_key_is_encrypted")}</p>
    {params.status === "deleted" && <p role="status" className={`${notices.notice} ${notices.success}`}>{message(en ? "en" : "vi", "workspace.ai-settings.page.key_removed")}</p>}
    {params.status === "error" && <p role="alert" className={`${notices.notice} ${notices.error}`}>{message(en ? "en" : "vi", "workspace.ai-settings.page.could_not_remove_the_key")}</p>}
    <div className={styles.layout}>
      <section className={surfaces.panel} aria-labelledby="configured-heading">
        <h2 id="configured-heading" className={styles.heading}>{message(en ? "en" : "vi", "workspace.ai-settings.page.configured_providers")}</h2>
        {configured.length === 0 && <p>{message(en ? "en" : "vi", "workspace.ai-settings.page.no_provider_keys_yet")}</p>}
        {configured.map(item => <article className={surfaces.row} key={item.provider}>
          <h3 className={styles.itemTitle}>{item.provider === "llama" ? message(en ? "en" : "vi", "providers.meta_llama") : item.provider === "meta" ? message(en ? "en" : "vi", "providers.meta_muse") : item.provider}</h3>
          <p>{item.model}</p>
          <form action={deleteCredential}><input type="hidden" name="provider" value={item.provider} /><input type="hidden" name="lang" value={lang} />
            <button className={actions.secondary}>{message(en ? "en" : "vi", "workspace.ai-settings.page.remove_key")}</button></form>
        </article>)}
      </section>
      <CredentialForm en={en} providers={providers} />
    </div>
  </div></main>;
}
