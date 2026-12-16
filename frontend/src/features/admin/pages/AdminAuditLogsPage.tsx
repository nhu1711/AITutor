import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { adminSystemApi } from "../api/adminSystemApi";
import { AdminLayout } from "../components/AdminLayout";

function formatTime(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString("vi-VN");
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Không tải được nhật ký kiểm toán.";
}

export function AdminAuditLogsPage() {
  const [actionFilter, setActionFilter] = useState("");
  const [limit, setLimit] = useState(50);

  const logsQuery = useQuery({
    queryKey: ["admin", "audit-logs", actionFilter, limit],
    queryFn: () => adminSystemApi.auditLogs({ action: actionFilter || undefined, limit }),
  });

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
              onChange={(e) => setActionFilter(e.target.value)}
            />
          </label>
          <label style={{ flex: "0 0 160px" }}>
            Số dòng
            <select value={limit} onChange={(e) => setLimit(Number(e.target.value))}>
              <option value={25}>25 dòng</option>
              <option value={50}>50 dòng</option>
              <option value={100}>100 dòng</option>
              <option value={200}>200 dòng</option>
            </select>
          </label>
        </div>

        {logsQuery.isLoading ? (
          <p className="admin-muted">Đang tải nhật ký kiểm toán…</p>
        ) : logsQuery.isError ? (
          <p className="admin-notice admin-notice--error" role="alert">
            {errorMessage(logsQuery.error)}
          </p>
        ) : logsQuery.data && logsQuery.data.length > 0 ? (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Người thực hiện</th>
                  <th>Hành động</th>
                  <th>Chi tiết (Metadata)</th>
                </tr>
              </thead>
              <tbody>
                {logsQuery.data.map((log) => (
                  <tr key={log.id}>
                    <td style={{ whiteSpace: "nowrap" }}>{formatTime(log.createdAt)}</td>
                    <td>
                      <strong>{log.actorFullName || log.actorEmail || "Hệ thống"}</strong>
                      {log.actorEmail && log.actorFullName ? (
                        <div className="admin-muted" style={{ fontSize: "0.82rem" }}>
                          {log.actorEmail}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      <span className="admin-pill admin-pill--code">{log.action}</span>
                    </td>
                    <td>
                      <code style={{ fontSize: "0.8rem", wordBreak: "break-word" }}>
                        {log.metadataJson}
                      </code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="admin-muted">Chưa có bản ghi nhật ký nào khớp điều kiện lọc.</p>
        )}
      </section>
    </AdminLayout>
  );
}
