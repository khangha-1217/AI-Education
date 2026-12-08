import assert from "node:assert/strict";
import test from "node:test";
import JSZip from "jszip";
import { extractCandidates, extractSource, sourceKind } from "../lib/import-questions.ts";

function samplePdf(lines) {
  const content = `BT /F1 12 Tf 50 750 Td 16 TL ${lines.map((line, index) =>
    `${index ? "T* " : ""}(${line.replace(/[()\\]/g, "\\$&")}) Tj`).join(" ")} ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
  ];
  let output = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => { offsets.push(Buffer.byteLength(output)); output += `${index + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = Buffer.byteLength(output);
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach(offset => { output += `${String(offset).padStart(10, "0")} 00000 n \n`; });
  output += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Uint8Array(Buffer.from(output));
}

test("DOCX text extraction flags embedded media and equations", async () => {
  const zip = new JSZip();
  zip.file("[Content_Types].xml", `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
  zip.file("_rels/.rels", `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  zip.file("word/document.xml", `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><w:body><w:p><w:r><w:t>Question 1. Choose a word</w:t></w:r></w:p><w:p><w:r><w:t>A. Good</w:t></w:r></w:p><w:p><w:r><w:t>B. Bad</w:t></w:r></w:p><m:oMath><m:r><m:t>x</m:t></m:r></m:oMath></w:body></w:document>`);
  zip.file("word/media/image1.png", new Uint8Array([137, 80, 78, 71]));
  const bytes = new Uint8Array(await zip.generateAsync({ type: "uint8array" }));
  assert.equal(sourceKind("questions.docx", bytes), "docx");
  const result = await extractSource(bytes, "docx");
  assert.match(result.text, /Choose a word/);
  assert.equal(result.hasImages, true);
  assert.equal(result.hasFormula, true);
  assert.equal(extractCandidates(result.text).length, 1);
});

test("PDF text layer extracts questions while image-only PDF gets scan fallback", async () => {
  const text = samplePdf(["Question 1. Choose a word", "A. Good", "B. Bad", "Answer: A"]);
  assert.equal(sourceKind("questions.pdf", text), "pdf");
  const extracted = await extractSource(text, "pdf");
  assert.match(extracted.text, /Choose a word/);
  assert.equal(extracted.scanned, false);
  assert.equal(extractCandidates(extracted.text).length, 1);
  const scan = await extractSource(samplePdf([]), "pdf");
  assert.equal(scan.scanned, true);
  assert.equal(sourceKind("fake.pdf", new Uint8Array([1, 2, 3])), null);
});
