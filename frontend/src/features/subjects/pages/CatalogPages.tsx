import { Link, useParams } from "react-router-dom";
import type { ReactNode } from "react";
import {
  useLesson,
  useLessons,
  useSubjects,
  useTopics,
} from "../hooks/useCatalog";
import {
  CatalogPageTemplate,
  DetailPageTemplate,
} from "../../../components/templates/Templates";
import { Badge } from "../../../components/ui/Badge";
import { Card } from "../../../components/ui/Card";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "../../../components/ui/States";
import { Button } from "../../../components/ui/Button";
function Query({
  loading,
  error,
  children,
}: {
  loading: boolean;
  error: Error | null;
  children: ReactNode;
}) {
  return loading ? (
    <LoadingState />
  ) : error ? (
    <ErrorState message={error.message} />
  ) : (
    <>{children}</>
  );
}
export function SubjectsPage() {
  const q = useSubjects();
  return (
    <CatalogPageTemplate title="Môn học">
      <Query loading={q.isLoading} error={q.error}>
        {q.data?.map((s) => (
          <Card key={s.id}>
            <Badge>{s.grade}</Badge>
            <h2>{s.name}</h2>
            <p>{s.description}</p>
            {s.available ? (
              <Link className="button" to={`/student/subjects/${s.id}/topics`}>
                Xem chủ đề
              </Link>
            ) : (
              <p className="muted">Sắp có nội dung</p>
            )}
          </Card>
        ))}
      </Query>
    </CatalogPageTemplate>
  );
}
export function TopicsPage() {
  const { subjectId = "" } = useParams();
  const q = useTopics(subjectId);
  return (
    <CatalogPageTemplate title="Chủ đề">
      <Query loading={q.isLoading} error={q.error}>
        {q.data?.length ? (
          q.data.map((t) => (
            <Card key={t.id}>
              <h2>{t.name}</h2>
              <p>{t.description}</p>
              <Link className="button" to={`/student/topics/${t.id}/lessons`}>
                Xem bài học
              </Link>
            </Card>
          ))
        ) : (
          <EmptyState />
        )}
      </Query>
    </CatalogPageTemplate>
  );
}
export function LessonsPage() {
  const { topicId = "" } = useParams();
  const q = useLessons(topicId);
  return (
    <CatalogPageTemplate title="Bài học">
      <Query loading={q.isLoading} error={q.error}>
        {q.data?.map((l) => (
          <Card key={l.id}>
            <Badge>{l.minutes} phút</Badge>
            <h2>{l.title}</h2>
            <p>{l.summary}</p>
            <Link className="button" to={`/student/lessons/${l.id}`}>
              Xem chi tiết
            </Link>
          </Card>
        ))}
      </Query>
    </CatalogPageTemplate>
  );
}
export function LessonPage() {
  const { lessonId = "" } = useParams();
  const q = useLesson(lessonId);
  return (
    <Query loading={q.isLoading} error={q.error}>
      {q.data && (
        <DetailPageTemplate>
          <div className="hero">
            <Badge>Kỹ năng mục tiêu</Badge>
            <h1>{q.data.title}</h1>
            <p>{q.data.summary}</p>
            <h2>{q.data.skill}</h2>
            <Link className="button" to={`/student/lessons/${q.data.id}/learn`}>
              Bắt đầu học
            </Link>
          </div>
        </DetailPageTemplate>
      )}
    </Query>
  );
}
export function ActivityPage() {
  return (
    <DetailPageTemplate>
      <div className="card">
        <h1>Hoạt động đang được chuẩn bị</h1>
        <p className="muted">
          Phase 1 chỉ thiết lập luồng và giao diện, chưa triển khai AI Tutor hay
          game.
        </p>
        <Button disabled>Tiếp tục (sắp có)</Button>
      </div>
    </DetailPageTemplate>
  );
}
