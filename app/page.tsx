"use client";

import { useEffect, useState } from "react";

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
      <header className="header">
        <a className="brand" href="#top">
          <span className="brandIcon">✦</span> Giáo dục AI
        </a>
        <nav aria-label={t.nav}>
          <a href="#tools">{t.nav}</a>
          <a href={"/library?lang=" + language}>
            {language === "vi" ? "Học liệu" : "Resources"}
          </a>
          <label className="switch">
            <span className="srOnly">{t.language}</span>
            <select
              value={language}
              onChange={(event) =>
                setLanguage(event.target.value as "vi" | "en")
              }
            >
              <option value="vi">Tiếng Việt</option>
              <option value="en">English</option>
            </select>
          </label>
        </nav>
      </header>
      <main id="top">
        <section className="hero">
          <div className="heroCopy">
            <p className="eyebrow">{t.label}</p>
            <h1>
              {t.title} <span>{t.titleAccent}</span>
            </h1>
            <p className="intro">{t.intro}</p>
            <a className="button" href="#tools">
              {t.explore}
            </a>
            <a className="accountLink" href={"/auth?lang=" + language}>
              {language === "vi" ? "Đăng nhập" : "Sign in"}
            </a>
          </div>
          <div className="visual" aria-hidden="true">
            <div className="preview">
              <div className="previewBar">
                <span>✦</span> Giáo dục AI
              </div>
              <div className="previewBody">
                <div className="previewNav">
                  <span className="previewActive">{t.nav}</span>
                  <span>{t.lesson}</span>
                  <span>{t.exam}</span>
                </div>
                <div className="previewContent">
                  <strong>{t.tools}</strong>
                  <div className="previewModule">
                    <span className="icon">✎</span>
                    <div>
                      {t.lesson}
                      <div className="previewLine" />
                    </div>
                  </div>
                  <div className="previewModule">
                    <span className="icon examIcon">☷</span>
                    <div>
                      {t.exam}
                      <div className="previewLine" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section className="tools" id="tools">
          <div className="sectionHead">
            <h2>{t.tools}</h2>
            <p>{t.toolsIntro}</p>
          </div>
          <div className="cards">
            <article className="card">
              <span className="icon" aria-hidden="true">
                ✎
              </span>
              <h3>{t.lesson}</h3>
              <p>{t.lessonText}</p>
            </article>
            <article className="card">
              <span className="icon examIcon" aria-hidden="true">
                ☷
              </span>
              <h3>{t.exam}</h3>
              <p>{t.examText}</p>
            </article>
          </div>
        </section>
        <aside>{t.note}</aside>
      </main>
      <footer>
        <span className="brand">
          <span className="brandIcon">✦</span> Giáo dục AI
        </span>
      </footer>
    </>
  );
}
