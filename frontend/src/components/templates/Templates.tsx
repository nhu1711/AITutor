import type { PropsWithChildren } from "react";
export const AuthPageTemplate = ({ children }: PropsWithChildren) => (
  <section className="card stack">{children}</section>
);
export const CatalogPageTemplate = ({
  title,
  children,
}: { title: string } & PropsWithChildren) => (
  <>
    <header className="hero">
      <h1>{title}</h1>
      <p className="muted">Chọn một nội dung để tiếp tục hành trình học tập.</p>
    </header>
    <section className="grid">{children}</section>
  </>
);
export const DetailPageTemplate = ({ children }: PropsWithChildren) => (
  <section className="stack">{children}</section>
);
export const LearningPageTemplate = DetailPageTemplate;
export const PracticePageTemplate = DetailPageTemplate;
export const AssessmentPageTemplate = DetailPageTemplate;
