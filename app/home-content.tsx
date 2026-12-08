"use client";

import { message } from "../lib/i18n";

import { useEffect, useState } from "react";
import actions from "./ui/actions.module.css";
import surfaces from "./ui/surfaces.module.css";
import { Select } from "./ui/select";
import styles from "./landing.module.css";

function Icon({ kind }: { kind: "brand" | "lesson" | "exam" }) {
  const paths = {
    brand: "M12 2v20M2 12h20M5 5l14 14M19 5 5 19",
    lesson: "M4 20h16M6 16l10-10 3 3-10 10H6v-3Z",
    exam: "M4 5h16M4 12h16M4 19h16",
  };
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[kind]} />
    </svg>
  );
}
export default function HomeContent({ signedIn }: { signedIn: boolean }) {
  const [language, setLanguage] = useState<"vi" | "en">("vi");
  useEffect(() => {
    document.documentElement.lang = language;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", message(language, "home.intro"));
  }, [language]);
  return (
    <>
      <header className={styles.header}>
        <a className={styles.brand} href="#top">
          <span className={styles.brandIcon}><Icon kind="brand" /></span> {message(language, "common.brand")}</a>
        <nav className={actions.navigation} aria-label={message(language, "home.nav")}>
          <a className={actions.navLink} href="#tools">{message(language, "home.nav")}</a>
          <a className={actions.navLink} href={"/library?lang=" + language}>
            {message(language, "home.resources")}
          </a>
          <label>
            <span className={styles.srOnly}>{message(language, "home.language")}</span>
            <Select
              value={language}
              onChange={(event) =>
                setLanguage(event.target.value as "vi" | "en")
              }
            >
              <option value="vi">{message(language, "common.language_vietnamese")}</option>
              <option value="en">{message(language, "common.language_english")}</option>
            </Select>
          </label>
        </nav>
      </header>
      <main className={styles.page} id="top">
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>{message(language, "home.label")}</p>
            <h1>
              {message(language, "home.title")} <span>{message(language, "home.titleAccent")}</span>
            </h1>
            <p className={styles.intro}>{message(language, "home.intro")}</p>
            <a className={actions.primary} href="#tools">
              {message(language, "home.explore")}
            </a>
            <a className={actions.secondary} href={(signedIn ? "/workspace?lang=" : "/auth?lang=") + language}>
              {signedIn
                ? message(language, "home.open_workspace")
                : message(language, "home.sign_in")}
            </a>
          </div>
          <div className={styles.visual} aria-hidden="true">
            <div className={`${styles.preview} ${surfaces.preview}`}>
              <div className={styles.previewBar}>
                <span><Icon kind="brand" /></span> {message(language, "common.brand")}</div>
              <div className={styles.previewBody}>
                <div className={styles.previewNav}>
                  <span className={styles.previewActive}>{message(language, "home.nav")}</span>
                  <span>{message(language, "home.lesson")}</span>
                  <span>{message(language, "home.exam")}</span>
                </div>
                <div className={styles.previewContent}>
                  <strong>{message(language, "home.tools")}</strong>
                  <div className={styles.previewModule}>
                    <span className={`${styles.icon} ${styles.lessonIcon}`}><Icon kind="lesson" /></span>
                    <div>
                      {message(language, "home.lesson")}
                      <div className={styles.previewLine} />
                    </div>
                  </div>
                  <div className={styles.previewModule}>
                    <span className={`${styles.icon} ${styles.examIcon}`}><Icon kind="exam" /></span>
                    <div>
                      {message(language, "home.exam")}
                      <div className={styles.previewLine} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section className={styles.tools} id="tools">
          <div className={styles.sectionHead}>
            <h2>{message(language, "home.tools")}</h2>
            <p>{message(language, "home.toolsIntro")}</p>
          </div>
          <div className={styles.cards}>
            <article className={surfaces.card}>
              <span className={`${styles.icon} ${styles.lessonIcon}`} aria-hidden="true"><Icon kind="lesson" /></span>
              <h3>{message(language, "home.lesson")}</h3>
              <p>{message(language, "home.lessonText")}</p>
            </article>
            <article className={surfaces.card}>
              <span className={`${styles.icon} ${styles.examIcon}`} aria-hidden="true"><Icon kind="exam" /></span>
              <h3>{message(language, "home.exam")}</h3>
              <p>{message(language, "home.examText")}</p>
            </article>
          </div>
        </section>
        <aside className={styles.note}>{message(language, "home.note")}</aside>
      </main>
      <footer className={styles.footer}>
        <span className={styles.brand}>
          <span className={styles.brandIcon}><Icon kind="brand" /></span> {message(language, "common.brand")}</span>
      </footer>
    </>
  );
}
