"use client";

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

const copy = {
  vi: {
    nav: "Công cụ",
    label: "Dành cho giáo viên",
    title: "Soạn bài và tạo đề",
    titleAccent: "cùng AI.",
    intro:
      "Một không gian hỗ trợ giáo viên chuẩn bị bài dạy và xây dựng đề kiểm tra với AI.",
    explore: "Khám phá công cụ",
    tools: "Công cụ dành cho bạn",
    toolsIntro:
      "Từ ý tưởng đến tài liệu có thể chỉnh sửa, mỗi bước đều do bạn quyết định.",
    lesson: "Soạn giáo án",
    lessonText:
      "Bắt đầu với môn học, chủ đề và mục tiêu. Tạo dàn ý hoặc giáo án đầy đủ để tiếp tục điều chỉnh theo lớp học của bạn.",
    exam: "Tạo đề kiểm tra",
    examText:
      "Xây dựng đề theo ma trận kiến thức, kết hợp câu hỏi từ ngân hàng riêng và rà soát đáp án trước khi sử dụng.",
    note: "AI hỗ trợ chuẩn bị. Giáo viên quyết định nội dung cuối cùng.",
    language: "Ngôn ngữ",
  },
  en: {
    nav: "Tools",
    label: "Made for teachers",
    title: "Plan lessons and build tests",
    titleAccent: "with AI.",
    intro:
      "A space to support teachers in preparing lessons and creating assessments with AI.",
    explore: "Explore the tools",
    tools: "Tools for your teaching",
    toolsIntro:
      "From an idea to an editable document, you remain in control at every step.",
    lesson: "Create lesson plans",
    lessonText:
      "Start with your subject, topic and objectives. Create an outline or a complete lesson plan to adapt for your classroom.",
    exam: "Build assessments",
    examText:
      "Create an assessment from a knowledge matrix, use questions from your own bank and review the answers before use.",
    note: "AI helps you prepare. Teachers decide the final content.",
    language: "Language",
  },
};

export default function Home() {
  const [language, setLanguage] = useState<"vi" | "en">("vi");
  const t = copy[language];
  useEffect(() => {
    document.documentElement.lang = language;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", copy[language].intro);
  }, [language]);
  return (
    <>
      <header className={`${styles.header} header`}>
        <a className={`${styles.brand} brand`} href="#top">
          <span className={styles.brandIcon}><Icon kind="brand" /></span> Giáo dục AI
        </a>
        <nav className={actions.navigation} aria-label={t.nav}>
          <a className={actions.navLink} href="#tools">{t.nav}</a>
          <a className={actions.navLink} href={"/library?lang=" + language}>
            {language === "vi" ? "Học liệu" : "Resources"}
          </a>
          <label className="switch">
            <span className="srOnly">{t.language}</span>
            <Select
              value={language}
              onChange={(event) =>
                setLanguage(event.target.value as "vi" | "en")
              }
            >
              <option value="vi">Tiếng Việt</option>
              <option value="en">English</option>
            </Select>
          </label>
        </nav>
      </header>
      <main className={styles.page} id="top">
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>{t.label}</p>
            <h1>
              {t.title} <span>{t.titleAccent}</span>
            </h1>
            <p className={styles.intro}>{t.intro}</p>
            <a className={actions.primary} href="#tools">
              {t.explore}
            </a>
            <a className={actions.secondary} href={"/auth?lang=" + language}>
              {language === "vi" ? "Đăng nhập" : "Sign in"}
            </a>
          </div>
          <div className={styles.visual} aria-hidden="true">
            <div className={`${styles.preview} ${surfaces.preview}`}>
              <div className={`${styles.previewBar} previewBar`}>
                <span><Icon kind="brand" /></span> Giáo dục AI
              </div>
              <div className="previewBody">
                <div className={`${styles.previewNav} previewNav`}>
                  <span className={`${styles.previewActive} previewActive`}>{t.nav}</span>
                  <span>{t.lesson}</span>
                  <span>{t.exam}</span>
                </div>
                <div className="previewContent">
                  <strong>{t.tools}</strong>
                  <div className={`${styles.previewModule} previewModule`}>
                    <span className={`${styles.icon} ${styles.lessonIcon}`}><Icon kind="lesson" /></span>
                    <div>
                      {t.lesson}
                      <div className={`${styles.previewLine} previewLine`} />
                    </div>
                  </div>
                  <div className={`${styles.previewModule} previewModule`}>
                    <span className={`${styles.icon} ${styles.examIcon}`}><Icon kind="exam" /></span>
                    <div>
                      {t.exam}
                      <div className={`${styles.previewLine} previewLine`} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section className={styles.tools} id="tools">
          <div className="sectionHead">
            <h2>{t.tools}</h2>
            <p>{t.toolsIntro}</p>
          </div>
          <div className={styles.cards}>
            <article className={surfaces.card}>
              <span className={`${styles.icon} ${styles.lessonIcon}`} aria-hidden="true"><Icon kind="lesson" /></span>
              <h3>{t.lesson}</h3>
              <p>{t.lessonText}</p>
            </article>
            <article className={surfaces.card}>
              <span className={`${styles.icon} ${styles.examIcon}`} aria-hidden="true"><Icon kind="exam" /></span>
              <h3>{t.exam}</h3>
              <p>{t.examText}</p>
            </article>
          </div>
        </section>
        <aside className={styles.note}>{t.note}</aside>
      </main>
      <footer className={styles.footer}>
        <span className={`${styles.brand} brand`}>
          <span className={styles.brandIcon}><Icon kind="brand" /></span> Giáo dục AI
        </span>
      </footer>
    </>
  );
}
