import JSZip from "jszip";
import mammoth from "mammoth";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";

export const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
export type SourceKind = "docx" | "pdf";
export type ImportedCandidate = {
  id: string;
  topic: string;
  kind: "multiple_choice" | "essay";
  difficulty: "recognition" | "comprehension" | "application" | "advanced_application";
  prompt: string;
  options: string[];
  answer_index: number | null;
  grading_guide: string;
  selected: boolean;
};
export type Extraction = { text: string; hasImages: boolean; hasFormula: boolean; scanned: boolean };

export function sourceKind(name: string, bytes: Uint8Array): SourceKind | null {
  const lower = name.toLocaleLowerCase();
  if (lower.endsWith(".pdf") && bytes.length >= 5 && new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-") return "pdf";
  if (lower.endsWith(".docx") && bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) return "docx";
  return null;
}

export async function extractSource(bytes: Uint8Array, kind: SourceKind): Promise<Extraction> {
  if (bytes.length === 0 || bytes.length > MAX_IMPORT_BYTES) throw new Error("size");
  if (kind === "docx") {
    const zip = await JSZip.loadAsync(bytes);
    if (!zip.file("word/document.xml")) throw new Error("unsupported");
    const expanded = Object.values(zip.files).reduce((sum, item) => sum + Number((item as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0), 0);
    if (expanded > 50 * 1024 * 1024) throw new Error("size");
    const xml = await zip.file("word/document.xml")!.async("string");
    const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    const text = value.slice(0, 1_000_000).trim();
    return { text, hasImages: Object.keys(zip.files).some(path => path.startsWith("word/media/")),
      hasFormula: /<m:oMath(?:Para)?[\s>]/.test(xml), scanned: text.length === 0 };
  }
  const loading = getDocument({ data: bytes.slice(), useSystemFonts: true, disableFontFace: true });
  const document = await loading.promise;
  try {
    if (document.numPages > 100) throw new Error("size");
    const pages: string[] = [];
    let hasImages = false;
    for (let index = 1; index <= document.numPages; index++) {
      const page = await document.getPage(index);
      const content = await page.getTextContent();
      pages.push(content.items.map(item => "str" in item ? `${item.str}${item.hasEOL ? "\n" : " "}` : "").join(""));
      const operators = await page.getOperatorList();
      if (operators.fnArray.some(code => code === OPS.paintImageXObject || code === OPS.paintInlineImageXObject)) hasImages = true;
      if (pages.join("\n").length > 1_000_000) throw new Error("size");
    }
    const text = pages.join("\n").trim();
    return { text, hasImages, hasFormula: /[∑∫√≠≈≤≥÷×]|\b(?:sin|cos|tan)\s*\(/i.test(text), scanned: text.length === 0 };
  } finally { await loading.destroy(); }
}

export function extractCandidates(text: string): ImportedCandidate[] {
  const normalized = text.replace(/\r\n?/g, "\n");
  const markers = [...normalized.matchAll(/(?:^|\n)\s*(?:Câu\s+|Question\s+)?(\d{1,3})\s*[.:)]\s*/gi)];
  if (markers.length === 0) return [];
  const candidates: ImportedCandidate[] = [];
  for (let index = 0; index < markers.length && index < 100; index++) {
    const marker = markers[index];
    const start = marker.index! + marker[0].length;
    const end = index + 1 < markers.length ? markers[index + 1].index! : normalized.length;
    const block = normalized.slice(start, end).trim();
    const lines = block.split("\n").map(line => line.trim()).filter(Boolean);
    const optionLines = lines.filter(line => /^[A-D][.:)]\s+/.test(line));
    const answerLine = lines.find(line => /^(?:Đáp án|Answer)\s*[:：]/i.test(line));
    const guideLine = lines.find(line => /^(?:Hướng dẫn chấm|Marking guide)\s*[:：]/i.test(line));
    const prompt = lines.filter(line => !/^[A-D][.:)]\s+/.test(line) &&
      !/^(?:Đáp án|Answer|Hướng dẫn chấm|Marking guide)\s*[:：]/i.test(line)).join("\n").slice(0, 10000);
    if (!prompt) continue;
    const options = optionLines.slice(0, 4).map(line => line.replace(/^[A-D][.:)]\s+/, "").slice(0, 1000));
    const answerLetter = answerLine?.match(/[:：]\s*([A-D])\b/i)?.[1]?.toUpperCase();
    const answerIndex = answerLetter ? answerLetter.charCodeAt(0) - 65 : null;
    candidates.push({ id: String(index + 1), topic: "", kind: options.length >= 2 ? "multiple_choice" : "essay",
      difficulty: "recognition", prompt, options, answer_index: answerIndex !== null && answerIndex < options.length ? answerIndex : null,
      grading_guide: guideLine?.replace(/^[^:：]+[:：]\s*/, "") ?? "", selected: true });
  }
  return candidates;
}
