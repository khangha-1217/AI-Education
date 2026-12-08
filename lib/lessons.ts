export type LessonMode = "outline" | "full";
export type LessonLanguage = "vi" | "en";
export type LessonInput = {
  mode: LessonMode;
  subject: string;
  grade: string;
  topic: string;
  periods: number;
  objectives: string;
  outputLanguage: LessonLanguage;
  templateCode: string;
  templateVersion: number;
};
export type LessonSection = { key: string; title: string; body: string };
export type TemplateSection = { key: string; vi: string; en: string };

export function parseLessonInput(form: FormData): LessonInput | null {
  const mode = form.get("mode");
  const subject = String(form.get("subject") ?? "").trim();
  const grade = String(form.get("grade") ?? "").trim();
  const topic = String(form.get("topic") ?? "").trim();
  const periods = Number(form.get("periods"));
  const objectives = String(form.get("objectives") ?? "").trim();
  const outputLanguage = form.get("output_language");
  const templateCode = String(form.get("template_code") ?? "");
  const templateVersion = Number(form.get("template_version"));
  if ((mode !== "outline" && mode !== "full") ||
    !subject || subject.length > 160 || !grade || grade.length > 80 || !topic || topic.length > 300 ||
    !Number.isInteger(periods) || periods < 1 || periods > 30 || !objectives || objectives.length > 10000 ||
    (outputLanguage !== "vi" && outputLanguage !== "en") || !templateCode || !Number.isInteger(templateVersion) || templateVersion < 1)
    return null;
  return { mode, subject, grade, topic, periods, objectives, outputLanguage, templateCode, templateVersion };
}

export function parseLessonSections(value: unknown, template: TemplateSection[], allowEmpty = false): LessonSection[] | null {
  if (!Array.isArray(value) || value.length !== template.length) return null;
  const result: LessonSection[] = [];
  for (let i = 0; i < template.length; i++) {
    const item = value[i];
    if (!item || typeof item !== "object" || item.key !== template[i].key ||
      typeof item.title !== "string" || !item.title.trim() || item.title.length > 160 ||
      typeof item.body !== "string" || (!allowEmpty && !item.body.trim()) || item.body.length > 20000) return null;
    result.push({ key: item.key, title: item.title.trim(), body: item.body.trim() });
  }
  return result;
}

export function parseProviderLesson(text: string, template: TemplateSection[]): LessonSection[] | null {
  let candidate: unknown;
  try { candidate = JSON.parse(text); }
  catch { return null; }
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return null;
  return parseLessonSections((candidate as { sections?: unknown }).sections, template);
}
