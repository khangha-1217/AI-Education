"use client";

import { useEffect, useRef, type ReactNode } from "react";
import styles from "./admin.module.css";

export function EditorHeading({ editingId, children }: { editingId?: string; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (window.location.hash === "#editor-heading" && window.matchMedia("(max-width: 63.999rem)").matches) {
      heading.current?.focus();
    }
  }, [editingId]);
  return <h2 className={styles.sectionTitle} id="editor-heading" ref={heading} tabIndex={-1}>{children}</h2>;
}
