"use client";

import { message, type Language } from "../../lib/i18n";
import controls from "../ui/form-controls.module.css";

export function CredentialInput({ name, language }: { name: "email" | "password"; language: Language }) {
  return <input
    className={controls.control}
    required
    type={name}
    name={name}
    autoComplete={name === "email" ? "email" : "current-password"}
    onInput={event => event.currentTarget.setCustomValidity("")}
    onInvalid={event => {
      const input = event.currentTarget;
      input.setCustomValidity("");
      if (input.validity.valueMissing) {
        input.setCustomValidity(name === "email"
          ? message(language, "auth.validation.email_required")
          : message(language, "auth.validation.password_required"));
      } else if (input.validity.typeMismatch) {
        input.setCustomValidity(message(language, "auth.validation.email_invalid"));
      }
    }}
  />;
}
