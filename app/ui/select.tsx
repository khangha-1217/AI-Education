import type { ComponentPropsWithRef } from "react";
import styles from "./form-controls.module.css";

export function Select({ className, ...props }: ComponentPropsWithRef<"select">) {
  const controlClassName = className ? `${styles.control} ${className}` : styles.control;
  const showChevron = !props.multiple && (props.size ?? 0) <= 1;

  return (
    <span className={styles.select} hidden={props.hidden}>
      <select {...props} className={controlClassName} />
      {showChevron && (
        <svg
          className={styles.chevron}
          aria-hidden="true"
          focusable="false"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m4 6 4 4 4-4" />
        </svg>
      )}
    </span>
  );
}
