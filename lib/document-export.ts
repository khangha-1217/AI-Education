import { existsSync } from "node:fs";
import JSZip from "jszip";
import PDFDocument from "pdfkit";
import type { Cell, ExamExportPayload, ExamQuestion } from "./exams";
import type { LessonLanguage, LessonMode, LessonSection } from "./lessons";

export type ExportFormat = "docx" | "pdf";
export type ExportFileRole = "document" | "answer_key";

export type LessonExportPayload = {
  mode: LessonMode;
  subject: string;
  grade: string;
  topic: string;
  periods: number;
  objectives: string;
  outputLanguage: LessonLanguage;
  templateCode: string;
  templateVersion: number;
  templateSource: string;
  sections: LessonSection[];
  version: number;
};

export type ExportDocumentSection = {
  heading: string;
  body: string;
};

export type ExportDocumentModel = {
  title: string;
  subtitle: string;
  metadata: Array<{ label: string; value: string }>;
  sections: ExportDocumentSection[];
};

export type PdfFontPaths = {
  regular: string;
  bold?: string;
};

export function isLessonExportPayload(value: unknown): value is LessonExportPayload {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  if (
    (item.mode !== "outline" && item.mode !== "full") ||
    typeof item.subject !== "string" || !item.subject.trim() ||
    typeof item.grade !== "string" || !item.grade.trim() ||
    typeof item.topic !== "string" || !item.topic.trim() ||
    typeof item.periods !== "number" || !Number.isInteger(item.periods) || item.periods < 1 ||
    typeof item.objectives !== "string" || !item.objectives.trim() ||
    (item.outputLanguage !== "vi" && item.outputLanguage !== "en") ||
    typeof item.templateCode !== "string" || !item.templateCode.trim() ||
    typeof item.templateVersion !== "number" || !Number.isInteger(item.templateVersion) || item.templateVersion < 1 ||
    typeof item.templateSource !== "string" ||
    typeof item.version !== "number" || !Number.isInteger(item.version) || item.version < 1 ||
    !Array.isArray(item.sections) || item.sections.length === 0
  ) {
    return false;
  }
  return item.sections.every(section =>
    section &&
    typeof section === "object" &&
    typeof (section as LessonSection).key === "string" &&
    typeof (section as LessonSection).title === "string" &&
    (section as LessonSection).title.trim().length > 0 &&
    typeof (section as LessonSection).body === "string",
  );
}

export function examExportToDocuments(payload: ExamExportPayload): {
  exam: ExportDocumentModel;
  answerKey: ExportDocumentModel;
} {
  const en = payload.language === "en";
  const totalPoints = Math.round(payload.questions.reduce((sum, q) => sum + q.points, 0) * 100) / 100;
  const difficultyText = (difficulty: Cell["difficulty"]) => {
    if (difficulty === "recognition") return en ? "Recognition" : "Nhận biết";
    if (difficulty === "comprehension") return en ? "Comprehension" : "Thông hiểu";
    if (difficulty === "application") return en ? "Application" : "Vận dụng";
    return en ? "Advanced application" : "Vận dụng cao";
  };

  const examSections: ExportDocumentSection[] = payload.questions.map((q, index) => {
    const heading = en
      ? `Question ${index + 1} (${q.points} pts)`
      : `Câu ${index + 1} (${q.points} điểm)`;
    if (q.kind === "multiple_choice") {
      const optionsText = (q.options ?? [])
        .map((opt, optIdx) => `${String.fromCharCode(65 + optIdx)}. ${opt}`)
        .join("\n");
      return { heading, body: `${q.prompt.trim()}\n${optionsText}` };
    }
    return { heading, body: q.prompt.trim() };
  });

  const answerSections: ExportDocumentSection[] = payload.questions.map((q, index) => {
    const heading = en
      ? `Question ${index + 1} (${q.points} pts)`
      : `Câu ${index + 1} (${q.points} điểm)`;
    const metaLine = `${q.topic} · ${difficultyText(q.difficulty)}`;
    if (q.kind === "multiple_choice") {
      const idx = q.answer_index ?? 0;
      const letter = String.fromCharCode(65 + idx);
      const optionText = q.options?.[idx] ?? "";
      return {
        heading,
        body: en
          ? `${metaLine}\nCorrect answer: ${letter}. ${optionText}`
          : `${metaLine}\nĐáp án đúng: ${letter}. ${optionText}`,
      };
    }
    return {
      heading,
      body: en
        ? `${metaLine}\nGrading guide:\n${(q.grading_guide ?? "").trim()}`
        : `${metaLine}\nHướng dẫn chấm:\n${(q.grading_guide ?? "").trim()}`,
    };
  });

  const sharedMeta = [
    { label: en ? "Questions" : "Số câu hỏi", value: String(payload.questions.length) },
    { label: en ? "Total points" : "Tổng điểm", value: String(totalPoints) },
    { label: en ? "Draft version" : "Phiên bản bản nháp", value: `v${payload.version}` },
  ];

  return {
    exam: {
      title: payload.title.trim(),
      subtitle: en ? `Assessment · v${payload.version}` : `Đề kiểm tra · v${payload.version}`,
      metadata: sharedMeta,
      sections: examSections,
    },
    answerKey: {
      title: en
        ? `${payload.title.trim()} — Answer Key & Grading Guide`
        : `${payload.title.trim()} — Đáp án & Hướng dẫn chấm`,
      subtitle: en ? `Answer Key · v${payload.version}` : `Đáp án và hướng dẫn chấm · v${payload.version}`,
      metadata: sharedMeta,
      sections: answerSections,
    },
  };
}

export function lessonExportToDocument(payload: LessonExportPayload): ExportDocumentModel {
  const en = payload.outputLanguage === "en";
  const modeLabel = payload.mode === "full"
    ? (en ? "Full lesson plan" : "Giáo án đầy đủ")
    : (en ? "Lesson outline" : "Dàn ý giáo án");
  return {
    title: payload.topic.trim(),
    subtitle: `${payload.subject.trim()} · ${en ? "Grade" : "Lớp"} ${payload.grade.trim()} · ${modeLabel}`,
    metadata: [
      { label: en ? "Periods" : "Số tiết", value: String(payload.periods) },
      { label: en ? "Objectives" : "Mục tiêu", value: payload.objectives.trim() },
      {
        label: en ? "Template" : "Mẫu tham chiếu",
        value: `${payload.templateSource} (v${payload.templateVersion})`,
      },
      { label: en ? "Draft version" : "Phiên bản bản nháp", value: `v${payload.version}` },
    ],
    sections: payload.sections.map(section => ({
      heading: section.title.trim(),
      body: section.body.trim(),
    })),
  };
}

export function sanitizeExportFilename(base: string, format: ExportFormat): string {
  const cleaned = base
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120)
    .replace(/[. ]+$/g, "");
  const stem = cleaned || "lesson-plan";
  return `${stem}.${format}`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function docxParagraph(text: string, style?: "Title" | "Subtitle" | "Heading1"): string {
  const lines = text.split(/\r?\n/);
  const runs = lines
    .map((line, index) => `${index > 0 ? "<w:br/>" : ""}<w:t xml:space="preserve">${escapeXml(line)}</w:t>`)
    .join("");
  const pPr = style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : "";
  return `<w:p>${pPr}<w:r>${runs}</w:r></w:p>`;
}

export async function buildDocxDocument(doc: ExportDocumentModel): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`,
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
  );
  zip.file(
    "word/_rels/document.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
  );
  zip.file(
    "word/styles.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="22"/></w:rPr></w:rPrDefault>
    <w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:styleId="Title">
    <w:name w:val="Title"/><w:pPr><w:spacing w:after="120"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="36"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Subtitle">
    <w:name w:val="Subtitle"/><w:pPr><w:spacing w:after="200"/></w:pPr>
    <w:rPr><w:sz w:val="24"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/><w:pPr><w:spacing w:before="240" w:after="100"/><w:keepNext/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="28"/></w:rPr>
  </w:style>
</w:styles>`,
  );

  const bodyParts: string[] = [
    docxParagraph(doc.title, "Title"),
    docxParagraph(doc.subtitle, "Subtitle"),
    ...doc.metadata.map(entry => docxParagraph(`${entry.label}: ${entry.value}`)),
    ...doc.sections.flatMap(section => [
      docxParagraph(section.heading, "Heading1"),
      docxParagraph(section.body || " "),
    ]),
  ];

  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyParts.join("\n    ")}
    <w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>
  </w:body>
</w:document>`,
  );

  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

const FONT_CANDIDATES: Array<{ regular: string; bold?: string }> = [
  { regular: "C:/Windows/Fonts/arial.ttf", bold: "C:/Windows/Fonts/arialbd.ttf" },
  { regular: "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf", bold: "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf" },
  { regular: "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", bold: "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" },
  { regular: "/System/Library/Fonts/Supplemental/Arial.ttf", bold: "/System/Library/Fonts/Supplemental/Arial Bold.ttf" },
];

export function resolvePdfFonts(): PdfFontPaths | null {
  const configured = process.env.EXPORT_PDF_FONT_PATH;
  if (configured && existsSync(configured)) {
    const bold = process.env.EXPORT_PDF_BOLD_FONT_PATH;
    return { regular: configured, bold: bold && existsSync(bold) ? bold : undefined };
  }
  for (const candidate of FONT_CANDIDATES) {
    if (existsSync(candidate.regular)) {
      return {
        regular: candidate.regular,
        bold: candidate.bold && existsSync(candidate.bold) ? candidate.bold : undefined,
      };
    }
  }
  return null;
}

export async function buildPdfDocument(
  doc: ExportDocumentModel,
  fonts: PdfFontPaths | null = resolvePdfFonts(),
): Promise<Uint8Array> {
  if (!fonts || !existsSync(fonts.regular)) {
    throw new Error("PDF_FONT_MISSING");
  }
  const pdf = new PDFDocument({ size: "A4", margin: 54 });
  const chunks: Buffer[] = [];
  pdf.on("data", (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<Uint8Array>((resolve, reject) => {
    pdf.on("end", () => resolve(new Uint8Array(Buffer.concat(chunks))));
    pdf.on("error", reject);
  });

  pdf.registerFont("body", fonts.regular);
  pdf.registerFont("bold", fonts.bold && existsSync(fonts.bold) ? fonts.bold : fonts.regular);

  pdf.font("bold").fontSize(18).text(doc.title);
  pdf.moveDown(0.3);
  pdf.font("body").fontSize(11).text(doc.subtitle);
  pdf.moveDown(0.6);

  for (const item of doc.metadata) {
    pdf.font("bold").fontSize(10).text(`${item.label}: `, { continued: true });
    pdf.font("body").fontSize(10).text(item.value);
    pdf.moveDown(0.25);
  }

  for (const section of doc.sections) {
    pdf.moveDown(0.5);
    pdf.font("bold").fontSize(13).text(section.heading);
    pdf.moveDown(0.25);
    pdf.font("body").fontSize(11).text(section.body || " ");
  }

  pdf.end();
  return finished;
}
