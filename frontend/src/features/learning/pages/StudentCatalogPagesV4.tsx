import { ArrowRight } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import {
  CatemyAvatarSvg,
  CatemyExploreSvg,
  CatemyMiniCatSvg,
  type MiniCatVariant,
} from "../../../components/ui/CatemyMascot";
import { ErrorState, LoadingState } from "../../../components/ui/States";
import { useGrades, useSubjects } from "../hooks/useLearning";
import "./studentHomeV4.css";
import "./studentTopicsV4.css";
import "./studentCatalogV4.css";

const CAT_VARIANTS: MiniCatVariant[] = [
  "catemy",
  "yellow",
  "orange",
  "blue",
  "pinkpatch",
  "black",
];

export function StudentGradesPageV4() {
  const query = useGrades();

  return (
    <div className="scv4-page">
      <section className="scv4-hero-wrap">
        <div className="scv4-container">
          <nav className="stv4-breadcrumb" aria-label="Đường dẫn">
            <Link to="/student">Trang chủ</Link>
            <span aria-hidden="true">/</span>
            <span>Chọn khối lớp</span>
          </nav>

          <div className="scv4-hero scv4-hero--emerald">
            <h1 className="scv4-hero-heading">
              <span className="shv4-sticker shv4-sticker--yellow">Chọn</span>
              <span className="shv4-sticker shv4-sticker--sky">Khối lớp</span>
            </h1>
            <CatemyExploreSvg className="scv4-hero-cat" />
          </div>
        </div>
      </section>

      <section className="scv4-band scv4-band--violet" aria-label="Danh sách khối lớp">
        <div className="scv4-container">
          {query.isLoading ? (
            <LoadingState />
          ) : query.error ? (
            <ErrorState
              message={
                query.error instanceof Error
                  ? query.error.message
                  : "Không tải được danh sách khối lớp."
              }
            />
          ) : (
            <div className="scv4-grid">
              {query.data?.map((grade, idx) => (
                <article className="scv4-card" key={grade.id}>
                  <div className="scv4-card-top">
                    <CatemyMiniCatSvg
                      variant={CAT_VARIANTS[idx % CAT_VARIANTS.length]}
                      className="scv4-card-cat"
                    />
                    <span className="scv4-badge">Khối {grade.code}</span>
                  </div>
                  <h2 className="scv4-card-title">{grade.name}</h2>
                  <Link
                    className="shv4-btn shv4-btn--yellow scv4-card-cta"
                    to={`/student/grades/${grade.id}/subjects`}
                  >
                    Khám phá
                  </Link>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <footer className="shv4-footer">
        <CatemyAvatarSvg className="shv4-footer-avatar" aria-hidden="true" />
        <span>Catemy · Nền tảng học tập và cá nhân hóa cùng AI Tutor</span>
      </footer>
    </div>
  );
}

export function StudentSubjectsPageV4() {
  const { gradeId = "" } = useParams();
  const query = useSubjects(gradeId);

  return (
    <div className="scv4-page">
      <section className="scv4-hero-wrap">
        <div className="scv4-container">
          <nav className="stv4-breadcrumb" aria-label="Đường dẫn">
            <Link to="/student">Trang chủ</Link>
            <span aria-hidden="true">/</span>
            <Link to="/student/grades">Khối lớp</Link>
            <span aria-hidden="true">/</span>
            <span>Môn học</span>
          </nav>

          <div className="scv4-hero scv4-hero--blue">
            <h1 className="scv4-hero-heading">
              <span className="shv4-sticker shv4-sticker--green">Chọn</span>
              <span className="shv4-sticker shv4-sticker--yellow">Môn học</span>
            </h1>
            <CatemyExploreSvg className="scv4-hero-cat" />
          </div>
        </div>
      </section>

      <section className="scv4-band scv4-band--cyan" aria-label="Danh sách môn học">
        <div className="scv4-container">
          {query.isLoading ? (
            <LoadingState />
          ) : query.error ? (
            <ErrorState
              message={
                query.error instanceof Error
                  ? query.error.message
                  : "Không tải được danh sách môn học."
              }
            />
          ) : (
            <div className="scv4-grid">
              {query.data?.map((subject, idx) =>
                subject.available ? (
                  <article className="scv4-card" key={subject.id}>
                    <div className="scv4-card-top">
                      <CatemyMiniCatSvg
                        variant={CAT_VARIANTS[(idx + 1) % CAT_VARIANTS.length]}
                        className="scv4-card-cat"
                      />
                      <span className="scv4-badge">Sẵn sàng</span>
                    </div>
                    <h2 className="scv4-card-title">{subject.name}</h2>
                    <Link
                      className="shv4-btn shv4-btn--yellow scv4-card-cta"
                      to={`/student/subjects/${subject.id}/topics`}
                    >
                      <span>Vào học</span>
                      <ArrowRight aria-hidden="true" size={18} />
                    </Link>
                  </article>
                ) : (
                  <article className="scv4-card is-disabled" key={subject.id}>
                    <div className="scv4-card-top">
                      <CatemyMiniCatSvg
                        variant={CAT_VARIANTS[(idx + 1) % CAT_VARIANTS.length]}
                        className="scv4-card-cat"
                      />
                      <span className="scv4-badge scv4-badge--muted">Đang chuẩn bị</span>
                    </div>
                    <h2 className="scv4-card-title">{subject.name}</h2>
                  </article>
                ),
              )}
            </div>
          )}
        </div>
      </section>

      <footer className="shv4-footer">
        <CatemyAvatarSvg className="shv4-footer-avatar" aria-hidden="true" />
        <span>Catemy · Nền tảng học tập và cá nhân hóa cùng AI Tutor</span>
      </footer>
    </div>
  );
}
