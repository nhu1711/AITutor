export function LoadingState() {
  return <p aria-live="polite">Đang tải…</p>;
}
export function EmptyState({
  message = "Chưa có nội dung.",
}: {
  message?: string;
}) {
  return (
    <div className="card">
      <p>{message}</p>
    </div>
  );
}
export function ErrorState({ message }: { message: string }) {
  return (
    <div className="card error" role="alert">
      {message}
    </div>
  );
}
