"use client";

import { useCallback, useState } from "react";
import type { LessonSection, TemplateSection } from "../../../lib/lessons";
import { LessonEditor } from "./lesson-editor";
import { LessonExport, type LessonExportFile, type LessonExportJob } from "./lesson-export";

type Draft = {
  id: string;
  topic: string;
  subject: string;
  grade: string;
  mode: string;
  output_language: "vi" | "en";
  template_code: string;
  template_version: number;
  sections: LessonSection[];
  version: number;
};

type Template = {
  code: string;
  source: string;
  version: number;
  sections: TemplateSection[];
};

export function LessonWorkbench({
  en,
  draft,
  template,
  suggestion,
  exportRequestId,
  exportStatus,
  exportJob,
  exportFiles,
}: {
  en: boolean;
  draft: Draft;
  template: Template;
  suggestion: LessonSection[] | null;
  exportRequestId: string;
  exportStatus?: string;
  exportJob: LessonExportJob | null;
  exportFiles: LessonExportFile[];
}) {
  const [liveVersion, setLiveVersion] = useState(draft.version);
  const [dirty, setDirty] = useState(false);
  const [hasSections, setHasSections] = useState(draft.sections.length > 0);

  const handleStateSync = useCallback((version: number, isDirty: boolean, nonEmpty: boolean) => {
    setLiveVersion(version);
    setDirty(isDirty);
    setHasSections(nonEmpty);
  }, []);

  return (
    <>
      <LessonEditor
        en={en}
        draft={draft}
        template={template}
        suggestion={suggestion}
        onStateSync={handleStateSync}
      />
      <LessonExport
        en={en}
        draftId={draft.id}
        draftVersion={liveVersion}
        dirty={dirty}
        hasSections={hasSections}
        initialRequestId={exportRequestId}
        exportStatus={exportStatus}
        job={exportJob}
        files={exportFiles}
      />
    </>
  );
}
