import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { adminSystemApi } from "../api/adminSystemApi";
import { AdminLayout } from "../components/AdminLayout";

const PAGE_SIZE = 20;

function formatTime(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString("vi-VN");
}

function formatMetadata(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "{}") return "—";
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const entries = Object.entries(parsed as Record<string, unknown>);
      if (entries.length === 0) return "—";
      return entries
        .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
        .join(" · ");
    }
    return trimmed;
  } catch {
    return trimmed;
  }
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Không tải được nhật ký kiểm toán.";
}

export function AdminAuditLogsPage() {
  const [actionFilter, setActionFilter] = useState("");
  const [page, setPage] = useState(0);

  const logsQuery = useQuery({
    queryKey: ["admin", "audit-logs", actionFilter, page],
    queryFn: () =>
      adminSystemApi.auditLogs({
        action: actionFilter || undefined,
        page,
        size: PAGE_SIZE,
      }),
  });

  const data = logsQuery.data;
  const startRow = data && data.totalCount > 0 ? data.page * data.pageSize + 1 : 0;
  const endRow = data ? Math.min((data.page + 1) * data.pageSize, data.totalCount) : 0;

  return (
    <AdminLayout>
      <section className="admin-hero">
        <h1>Nhật ký kiểm toán</h1>
      </section>

      <section className="admin-table-card" aria-label="Bộ lọc và danh sách nhật ký kiểm toán">
        <div className="admin-filter-bar">
          <label>
            Mã hành động
            <input
              type="search"
              placeholder="AI_TUTOR, USER_STATUS, ASSESSMENT, LOGIN…"
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(0);
              }}
            />
          </label>
        </div>

        {logsQuery.isLoading ? (
          <p className="admin-muted" style={{ padding: "1rem" }}>
            Đang tải nhật ký kiểm toán…
          </p>
        ) : logsQuery.isError ? (
          <p className="admin-notice admin-notice--error" role="alert">
            {errorMessage(logsQuery.error)}
          </p>
        ) : data && data.items.length > 0 ? (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Người thực hiện</th>
                    <th>Hành động</th>
                    <th>Chi tiết</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((log) => (
                    <tr key={log.id}>
                      <td style={{ whiteSpace: "nowrap" }}>{formatTime(log.createdAt)}</td>
                      <td>
                        <strong>{log.actorFullName || log.actorEmail || "Hệ thống"}</strong>
                        {log.actorEmail && log.actorFullName ? (
                          <div className="admin-muted" style={{ fontSize: "0.78rem" }}>
                            {log.actorEmail}
                          </div>
                        ) : null}
                      </td>
                      <td>
                        <span className="admin-pill admin-pill--code">{log.action}</span>
                      </td>
                      <td>
                        <span
                          className="admin-muted"
                          style={{
                            fontFamily: "ui-monospace, SFMono-Regular, Consolas, monospace",
                            fontSize: "0.78rem",
                            wordBreak: "break-word",
                          }}
                        >
                          {formatMetadata(log.metadataJson)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0.75rem",
                padding: "0.75rem 1rem",
                borderTop: "1px solid var(--adm-border)",
                background: "var(--adm-subtle)",
              }}
            >
              <span className="admin-muted">
                Hiển thị {startRow}–{endRow} / {data.totalCount.toLocaleString("vi-VN")} bản ghi
              </span>
              <div className="admin-inline-actions">
                <button
                  type="button"
                  className="admin-btn-secondary"
                  disabled={data.page <= 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  ← Trang trước
                </button>
                <span className="admin-muted" style={{ padding: "0 0.35rem" }}>
                  Trang {data.page + 1} / {data.totalPages}
                </span>
                <button
                  type="button"
                  className="admin-btn-secondary"
                  disabled={data.page + 1 >= data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Trang sau →
                </button>
              </div>
            </div>
          </>
        ) : (
          <p className="admin-muted" style={{ padding: "1rem" }}>
            Chưa có bản ghi nhật ký nào khớp điều kiện lọc.
          </p>
        )}
      </section>
    </AdminLayout>
  );
}
