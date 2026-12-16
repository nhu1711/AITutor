import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ScrollText } from "lucide-react";
import QRCode from "qrcode";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { AuthPageLayout } from "../../auth/components/AuthPageLayout";
import { adminAuthApi } from "../api/adminAuthApi";
import { adminSystemApi } from "../api/adminSystemApi";
import { AdminAssessmentSets } from "../components/AdminAssessmentSets";
import { AdminLayout } from "../components/AdminLayout";

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Có lỗi xảy ra. Vui lòng thử lại.";
}

export function AdminLoginPage() {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const result = await adminAuthApi.login({ identifier, password });
      navigate(result.mfaEnrolled ? "/admin/mfa/verify" : "/admin/mfa/setup");
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthPageLayout
      eyebrow="KHU VỰC QUẢN TRỊ"
      title="Đăng nhập quản trị"
      description="Xác minh mật khẩu trước, sau đó xác thực bằng Google Authenticator."
    >
      <form className="auth-form" onSubmit={submit}>
        <label className="auth-field">
          <span>Tên đăng nhập hoặc email</span>
          <Input
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            autoComplete="username"
            required
          />
        </label>
        <label className="auth-field">
          <span>Mật khẩu</span>
          <Input
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        {error && (
          <p className="auth-alert auth-alert--error" role="alert">
            {error}
          </p>
        )}
        <Button className="auth-submit" disabled={submitting}>
          {submitting ? "Đang xác thực..." : "Tiếp tục"}
        </Button>
        <Link className="auth-inline-link" to="/login">
          Về đăng nhập người dùng
        </Link>
      </form>
    </AuthPageLayout>
  );
}

export function AdminMfaSetupPage() {
  const navigate = useNavigate();
  const [uri, setUri] = useState("");
  const [qr, setQr] = useState("");
  const [code, setCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    adminAuthApi
      .setup()
      .then((result) => {
        setUri(result.otpauthUri);
        return QRCode.toDataURL(result.otpauthUri);
      })
      .then(setQr)
      .catch((reason) => setError(errorMessage(reason)));
  }, []);
  async function confirm(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const result = await adminAuthApi.confirm({ code });
      setRecoveryCodes(result.recoveryCodes);
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }
  if (recoveryCodes.length)
    return (
      <AuthPageLayout
        eyebrow="BƯỚC QUAN TRỌNG"
        title="Lưu recovery codes"
        description="Mỗi mã chỉ dùng một lần. Hãy lưu chúng ở nơi an toàn; chúng sẽ không hiển thị lại."
      >
        <div className="auth-form">
          <pre className="admin-recovery-codes">{recoveryCodes.join("\n")}</pre>
          <Button
            className="auth-submit"
            onClick={() => navigate("/admin/mfa/verify")}
          >
            Tôi đã lưu mã
          </Button>
        </div>
      </AuthPageLayout>
    );
  return (
    <AuthPageLayout
      eyebrow="BẢO MẬT QUẢN TRỊ"
      title="Thiết lập Google Authenticator"
      description="Mở Google Authenticator, quét QR code, rồi nhập mã sáu số hiện trên ứng dụng."
    >
      <form className="auth-form" onSubmit={confirm}>
        {qr && (
          <img
            className="admin-qr"
            src={qr}
            alt="QR code để thêm AI Tutor vào Google Authenticator"
          />
        )}
        {uri && (
          <p className="auth-password-hint">
            Không chia sẻ QR code này với bất kỳ ai.
          </p>
        )}
        <label className="auth-field">
          <span>Mã từ ứng dụng</span>
          <Input
            inputMode="numeric"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            required
          />
        </label>
        {error && (
          <p className="auth-alert auth-alert--error" role="alert">
            {error}
          </p>
        )}
        <Button className="auth-submit">Kích hoạt MFA</Button>
      </form>
    </AuthPageLayout>
  );
}

export function AdminMfaVerifyPage() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  async function verify(event: React.FormEvent) {
    event.preventDefault();
    try {
      await adminAuthApi.verify({ code });
      navigate("/admin");
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }
  return (
    <AuthPageLayout
      eyebrow="XÁC THỰC BƯỚC HAI"
      title="Nhập mã Google Authenticator"
      description="Nhập mã sáu chữ số hiện tại từ ứng dụng xác thực của bạn."
    >
      <form className="auth-form" onSubmit={verify}>
        <label className="auth-field">
          <span>Mã xác thực</span>
          <Input
            inputMode="numeric"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            required
          />
        </label>
        {error && (
          <p className="auth-alert auth-alert--error" role="alert">
            {error}
          </p>
        )}
        <Button className="auth-submit">Xác thực</Button>
        <Link className="auth-inline-link" to="/admin/recovery">
          Dùng recovery code
        </Link>
      </form>
    </AuthPageLayout>
  );
}

export function AdminRecoveryPage() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  async function verify(event: React.FormEvent) {
    event.preventDefault();
    try {
      await adminAuthApi.recovery({ code });
      navigate("/admin");
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }
  return (
    <AuthPageLayout
      eyebrow="KHÔI PHỤC QUẢN TRỊ"
      title="Dùng recovery code"
      description="Nhập một recovery code chưa dùng. Mỗi mã chỉ có giá trị một lần."
    >
      <form className="auth-form" onSubmit={verify}>
        <label className="auth-field">
          <span>Recovery code</span>
          <Input
            inputMode="numeric"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            required
          />
        </label>
        {error && (
          <p className="auth-alert auth-alert--error" role="alert">
            {error}
          </p>
        )}
        <Button className="auth-submit">Xác thực</Button>
      </form>
    </AuthPageLayout>
  );
}

function AdminDashboardContent() {
  const summaryQuery = useQuery({
    queryKey: ["admin", "dashboard", "summary"],
    queryFn: () => adminSystemApi.dashboardSummary(),
  });

  const data = summaryQuery.data;

  return (
    <>
      <section className="admin-hero">
        <h1>Tổng quan</h1>
      </section>

      {summaryQuery.isLoading ? (
        <p className="admin-muted">Đang tải số liệu…</p>
      ) : summaryQuery.isError ? (
        <p className="admin-notice admin-notice--error" role="alert">
          {errorMessage(summaryQuery.error)}
        </p>
      ) : data ? (
        <>
          <section className="admin-kpi-grid" aria-label="Chỉ số tổng quan hệ thống">
            <div className="admin-kpi">
              <strong>{data.totalUsers}</strong>
              <span>Tài khoản ({data.activeStudents} HS)</span>
            </div>
            <div className={`admin-kpi ${data.pendingTeachers > 0 ? "admin-kpi--highlight" : ""}`}>
              <strong>{data.pendingTeachers}</strong>
              <span>GV chờ duyệt</span>
            </div>
            <div className="admin-kpi">
              <strong>{data.approvedMaterials}</strong>
              <span>Học liệu ({data.publishedLessons} bài)</span>
            </div>
            <div className="admin-kpi">
              <strong>{data.publishedAssessmentSets}</strong>
              <span>Bộ đề công bố</span>
            </div>
            <div
              className={`admin-kpi ${data.aiTutorEmergencyDisabled ? "admin-kpi--highlight" : ""}`}
            >
              <strong>
                {data.aiTutorEmergencyDisabled
                  ? "TẮT KHẨN CẤP"
                  : data.aiTutorEnabled
                    ? "Đang bật"
                    : "Đang tắt"}
              </strong>
              <span>AI Tutor ({data.totalAiSessions} phiên)</span>
            </div>
            <div className="admin-kpi">
              <strong>{data.totalAiTokens.toLocaleString("vi-VN")}</strong>
              <span>Tổng Token AI</span>
            </div>
          </section>

          <section className="admin-panel" aria-label="Nhật ký kiểm toán gần nhất">
            <div className="admin-material-card-head">
              <h2 style={{ border: "none", paddingBottom: 0 }}>Nhật ký gần nhất</h2>
              <Link className="admin-btn-secondary" to="/admin/audit-logs" style={{ textDecoration: "none" }}>
                <ScrollText aria-hidden="true" size={15} />
                <span>Xem tất cả</span>
              </Link>
            </div>
            {data.recentAuditLogs.length > 0 ? (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Thời gian</th>
                      <th>Người thực hiện</th>
                      <th>Hành động</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentAuditLogs.map((log) => (
                      <tr key={log.id}>
                        <td style={{ whiteSpace: "nowrap" }}>
                          {new Date(log.createdAt).toLocaleString("vi-VN")}
                        </td>
                        <td>{log.actorFullName || log.actorEmail || "Hệ thống"}</td>
                        <td>
                          <span className="admin-pill admin-pill--code">{log.action}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="admin-muted">Chưa có bản ghi nhật ký.</p>
            )}
          </section>
        </>
      ) : null}
    </>
  );
}

export function AdminDashboardPage() {
  return (
    <AdminLayout>
      <AdminDashboardContent />
    </AdminLayout>
  );
}

export function AdminAssessmentSetsPage() {
  return (
    <AdminLayout>
      <AdminAssessmentSets />
    </AdminLayout>
  );
}
