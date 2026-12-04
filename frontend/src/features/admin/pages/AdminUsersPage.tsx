import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AdminLayout, useAdminSession } from "../components/AdminLayout";
import { adminUserApi } from "../api/adminUserApi";
import type { AdminRole, AdminUserStatus, AdminUserSummary } from "../../../types/admin";

const ROLE_LABELS: Record<AdminRole, string> = {
  STUDENT: "Học sinh",
  TEACHER: "Giáo viên",
  PARENT: "Phụ huynh",
  ADMIN: "Quản trị viên",
};

const STATUS_LABELS: Record<AdminUserStatus, string> = {
  ACTIVE: "Đang hoạt động",
  INACTIVE: "Tạm ngưng",
  LOCKED: "Đã khóa",
};

const APPROVAL_LABELS: Record<AdminUserSummary["teacherApprovalStatus"], string> = {
  NOT_APPLICABLE: "—",
  PENDING: "Chờ phê duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Từ chối",
};

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Thao tác chưa thành công.";

function formatDate(value: string | null) {
  if (!value) return "Chưa có";
  return new Date(value).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function AdminUsersContent() {
  const session = useAdminSession();
  const cache = useQueryClient();

  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [approvalFilter, setApprovalFilter] = useState("");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [noticeIsError, setNoticeIsError] = useState(false);

  const usersQuery = useQuery({
    queryKey: ["admin", "users", roleFilter, statusFilter, approvalFilter, search],
    queryFn: () =>
      adminUserApi.list({
        role: roleFilter || undefined,
        status: statusFilter || undefined,
        teacherApprovalStatus: approvalFilter || undefined,
        q: search || undefined,
      }),
  });

  const allUsersQuery = useQuery({
    queryKey: ["admin", "users", "summary"],
    queryFn: () => adminUserApi.list(),
  });

  const stats = useMemo(() => {
    const items = allUsersQuery.data ?? [];
    return {
      total: items.length,
      pendingTeachers: items.filter(
        (u) => u.role === "TEACHER" && u.teacherApprovalStatus === "PENDING",
      ).length,
      active: items.filter((u) => u.status === "ACTIVE").length,
      restricted: items.filter((u) => u.status !== "ACTIVE").length,
    };
  }, [allUsersQuery.data]);

  const mutate = useMutation({
    mutationFn: async (work: () => Promise<unknown>) => work(),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: (error) => {
      setNoticeIsError(true);
      setNotice(errorMessage(error));
    },
  });

  function runAction(work: () => Promise<unknown>, successText: string) {
    setNotice("");
    setNoticeIsError(false);
    mutate.mutate(async () => {
      await work();
      setNotice(successText);
    });
  }

  const pendingOnlyActive = roleFilter === "TEACHER" && approvalFilter === "PENDING";

  function togglePendingTeachers() {
    if (pendingOnlyActive) {
      setRoleFilter("");
      setApprovalFilter("");
    } else {
      setRoleFilter("TEACHER");
      setApprovalFilter("PENDING");
    }
  }

  return (
    <>
      <section className="admin-hero">
        <div>
          <h1>Quản lý tài khoản và phân quyền</h1>
          <p>
            Tra cứu tài khoản, duyệt giáo viên chờ phê duyệt, điều chỉnh vai trò và khóa/mở khóa
            quyền truy cập.
          </p>
        </div>
      </section>

      <section className="admin-kpi-grid" aria-label="Tổng quan tài khoản">
        <div className="admin-kpi">
          <strong>{stats.total}</strong>
          <span>Tổng tài khoản</span>
        </div>
        <div
          className={`admin-kpi ${stats.pendingTeachers > 0 ? "admin-kpi--highlight" : ""}`}
        >
          <strong>{stats.pendingTeachers}</strong>
          <span>Giáo viên chờ phê duyệt</span>
        </div>
        <div className="admin-kpi">
          <strong>{stats.active}</strong>
          <span>Đang hoạt động</span>
        </div>
        <div className="admin-kpi">
          <strong>{stats.restricted}</strong>
          <span>Tạm ngưng / Đã khóa</span>
        </div>
      </section>

      {notice && (
        <p
          role={noticeIsError ? "alert" : "status"}
          className={`admin-notice ${noticeIsError ? "admin-notice--error" : ""}`}
        >
          {notice}
        </p>
      )}

      <section className="admin-panel">
        <div className="admin-filter-bar">
          <label>
            Tìm tài khoản
            <input
              type="search"
              placeholder="Tên đăng nhập, email hoặc họ tên…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label>
            Vai trò
            <select
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
            >
              <option value="">Tất cả vai trò</option>
              <option value="STUDENT">Học sinh</option>
              <option value="TEACHER">Giáo viên</option>
              <option value="PARENT">Phụ huynh</option>
              <option value="ADMIN">Quản trị viên</option>
            </select>
          </label>
          <label>
            Trạng thái
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="ACTIVE">Đang hoạt động</option>
              <option value="INACTIVE">Tạm ngưng</option>
              <option value="LOCKED">Đã khóa</option>
            </select>
          </label>
          <label>
            Duyệt giáo viên
            <select
              value={approvalFilter}
              onChange={(event) => setApprovalFilter(event.target.value)}
            >
              <option value="">Tất cả</option>
              <option value="PENDING">Chờ phê duyệt</option>
              <option value="APPROVED">Đã duyệt</option>
              <option value="REJECTED">Từ chối</option>
            </select>
          </label>
          <button
            type="button"
            className={`admin-quick-btn ${pendingOnlyActive ? "is-active" : ""}`}
            aria-pressed={pendingOnlyActive}
            onClick={togglePendingTeachers}
          >
            Giáo viên chờ duyệt ({stats.pendingTeachers})
          </button>
        </div>

        {usersQuery.isLoading ? (
          <p>Đang tải danh sách tài khoản…</p>
        ) : usersQuery.error ? (
          <p role="alert" className="admin-notice admin-notice--error">
            {errorMessage(usersQuery.error)}
          </p>
        ) : !usersQuery.data?.length ? (
          <p>Không tìm thấy tài khoản nào khớp bộ lọc.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Tài khoản</th>
                  <th>Vai trò</th>
                  <th>Trạng thái</th>
                  <th>Phê duyệt giáo viên</th>
                  <th>Ngày tạo</th>
                </tr>
              </thead>
              <tbody>
                {usersQuery.data.map((user) => {
                  const isSelf = session?.id === user.id;
                  return (
                    <tr key={user.id}>
                      <td>
                        <div className="admin-user-cell">
                          <strong>
                            {user.fullName?.trim() || user.username}
                            {isSelf ? " (Bạn)" : ""}
                          </strong>
                          <small>
                            @{user.username}
                            {user.email ? ` · ${user.email}` : ""}
                          </small>
                          <small>
                            {user.emailVerified ? "Đã xác thực email" : "Chưa xác thực email"}
                            {user.gradeName ? ` · ${user.gradeName}` : ""}
                          </small>
                        </div>
                      </td>
                      <td>
                        <select
                          aria-label={`Vai trò của ${user.username}`}
                          value={user.role}
                          disabled={mutate.isPending || isSelf}
                          onChange={(event) => {
                            const nextRole = event.target.value as AdminRole;
                            runAction(
                              () => adminUserApi.updateRole(user.id, { role: nextRole }),
                              `Đã cập nhật vai trò của @${user.username} thành ${ROLE_LABELS[nextRole]}.`,
                            );
                          }}
                        >
                          <option value="STUDENT">Học sinh</option>
                          <option value="TEACHER">Giáo viên</option>
                          <option value="PARENT">Phụ huynh</option>
                          <option value="ADMIN">Quản trị viên</option>
                        </select>
                      </td>
                      <td>
                        <select
                          aria-label={`Trạng thái của ${user.username}`}
                          value={user.status}
                          disabled={mutate.isPending || isSelf}
                          onChange={(event) => {
                            const nextStatus = event.target.value as AdminUserStatus;
                            runAction(
                              () => adminUserApi.updateStatus(user.id, { status: nextStatus }),
                              `Đã cập nhật trạng thái của @${user.username} thành ${STATUS_LABELS[nextStatus]}.`,
                            );
                          }}
                        >
                          <option value="ACTIVE">Đang hoạt động</option>
                          <option value="INACTIVE">Tạm ngưng</option>
                          <option value="LOCKED">Đã khóa</option>
                        </select>
                      </td>
                      <td>
                        {user.role === "TEACHER" ? (
                          <div>
                            <span
                              className={`admin-pill admin-pill--${user.teacherApprovalStatus.toLowerCase()}`}
                            >
                              {APPROVAL_LABELS[user.teacherApprovalStatus]}
                            </span>
                            {user.teacherReviewedBy && (
                              <div>
                                <small>
                                  Bởi @{user.teacherReviewedBy} · {formatDate(user.teacherReviewedAt)}
                                </small>
                              </div>
                            )}
                            <div className="admin-inline-actions">
                              {user.teacherApprovalStatus !== "APPROVED" && (
                                <button
                                  type="button"
                                  className="admin-btn-approve"
                                  disabled={mutate.isPending}
                                  onClick={() =>
                                    runAction(
                                      () =>
                                        adminUserApi.reviewTeacher(user.id, {
                                          decision: "APPROVED",
                                        }),
                                      `Đã phê duyệt tài khoản giáo viên @${user.username}.`,
                                    )
                                  }
                                >
                                  Phê duyệt
                                </button>
                              )}
                              {user.teacherApprovalStatus !== "REJECTED" && (
                                <button
                                  type="button"
                                  className="admin-btn-reject"
                                  disabled={mutate.isPending}
                                  onClick={() =>
                                    runAction(
                                      () =>
                                        adminUserApi.reviewTeacher(user.id, {
                                          decision: "REJECTED",
                                        }),
                                      `Đã từ chối tài khoản giáo viên @${user.username}.`,
                                    )
                                  }
                                >
                                  Từ chối
                                </button>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="admin-pill admin-pill--neutral">Không áp dụng</span>
                        )}
                      </td>
                      <td>{formatDate(user.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

export function AdminUsersPage() {
  return (
    <AdminLayout>
      <AdminUsersContent />
    </AdminLayout>
  );
}
