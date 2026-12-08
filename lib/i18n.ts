import vi from "../locales/vi.properties";
import en from "../locales/en.properties";

export type Language = "vi" | "en";

export function message(language: Language, key: string, values: Record<string, string | number> = {}): string {
  const text = (language === "en" ? en : vi)[key];
  if (text === undefined) throw new Error(`Missing ${language} message: ${key}`);
  return text.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    Object.hasOwn(values, name) ? String(values[name]) : placeholder);
}
