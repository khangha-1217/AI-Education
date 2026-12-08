"use client";

import { message } from "../../../lib/i18n";

import { useActionState, useEffect, useState } from "react";
import type { AIProvider } from "../../../lib/ai-credentials";
import { loadModels, saveCredential, type CredentialState } from "./actions";
import actions from "../../ui/actions.module.css";
import controls from "../../ui/form-controls.module.css";
import notices from "../../ui/notices.module.css";
import { Select } from "../../ui/select";
import surfaces from "../../ui/surfaces.module.css";
import styles from "./credential-form.module.css";

const initial: CredentialState = { error: null, saved: false };

export function CredentialForm({ en, providers }: { en: boolean; providers: readonly AIProvider[] }) {
  const [state, save, pending] = useActionState(saveCredential, initial);
  const [provider, setProvider] = useState<AIProvider>("openai");
  const [apiKey, setApiKey] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState("");
  const [listError, setListError] = useState<CredentialState["error"]>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (state.saved) { setApiKey(""); setModels([]); setModel(""); }
  }, [state]);
  const load = async () => {
    setLoading(true);
    setListError(null);
    try {
      const result = await loadModels(provider, apiKey);
      setModels(result.models);
      setModel(result.models[0] ?? "");
      setListError(result.error);
    } catch { setListError("provider"); }
    finally { setLoading(false); }
  };
  const error = state.error ?? listError;
  return <form className={`${surfaces.panel} ${styles.form}`} action={save} aria-labelledby="provider-form-heading">
    <h2 id="provider-form-heading" className={styles.heading}>{message(en ? "en" : "vi", "workspace.ai-settings.credential-form.add_or_replace_a_key")}</h2>
    {state.saved && <p role="status" className={`${notices.notice} ${notices.success}`}>{message(en ? "en" : "vi", "workspace.ai-settings.credential-form.key_saved")}</p>}
    {error && <p role="alert" className={`${notices.notice} ${notices.error}`}>
      {error === "configuration" ? (message(en ? "en" : "vi", "workspace.ai-settings.credential-form.this_provider_is_not_configured_on_the_server"))
        : error === "provider" ? (message(en ? "en" : "vi", "workspace.ai-settings.credential-form.could_not_load_models_with_this_key_check_the"))
          : error === "invalid" ? (message(en ? "en" : "vi", "workspace.ai-settings.credential-form.choose_a_provider_model_and_valid_key"))
            : message(en ? "en" : "vi", "workspace.ai-settings.credential-form.could_not_save_the_key")}
    </p>}
    <label className={styles.field}>{message(en ? "en" : "vi", "workspace.ai-settings.credential-form.provider")}
      <Select name="provider" value={provider} onChange={event => {
        setProvider(event.target.value as AIProvider); setApiKey(""); setModels([]); setModel(""); setListError(null);
      }}>
        {providers.map(item => <option value={item} key={item}>{item === "meta" ? message(en ? "en" : "vi", "providers.meta_muse") : item === "llama" ? message(en ? "en" : "vi", "providers.meta_llama_self_hosted") : item}</option>)}
      </Select>
    </label>
    <label className={styles.field}>{message(en ? "en" : "vi", "workspace.ai-settings.credential-form.api_key")}
      <input className={controls.control} name="api_key" type="password" autoComplete="off" required value={apiKey}
        onChange={event => { setApiKey(event.target.value); setModels([]); setModel(""); }} />
    </label>
    <button className={actions.secondary} type="button" disabled={loading || !apiKey} onClick={load}>
      {loading ? (message(en ? "en" : "vi", "workspace.ai-settings.credential-form.loading_models")) : message(en ? "en" : "vi", "workspace.ai-settings.credential-form.load_available_models")}
    </button>
    <label className={styles.field}>{message(en ? "en" : "vi", "workspace.ai-settings.credential-form.model")}
      <Select name="model" value={model} required disabled={models.length === 0} onChange={event => setModel(event.target.value)}>
        {models.length === 0 && <option value="">{message(en ? "en" : "vi", "workspace.ai-settings.credential-form.load_models_first")}</option>}
        {models.map(item => <option value={item} key={item}>{item}</option>)}
      </Select>
    </label>
    <button className={actions.primary} disabled={pending || !model}>{pending ? (message(en ? "en" : "vi", "workspace.ai-settings.credential-form.saving")) : message(en ? "en" : "vi", "workspace.ai-settings.credential-form.save_key")}</button>
  </form>;
}
