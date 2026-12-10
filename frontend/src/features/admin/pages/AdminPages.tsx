import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Bot,
  ClipboardCheck,
  FileText,
  Layers,
  Users,
} from "lucide-react";
import QRCode from "qrcode";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { AuthPageLayout } from "../../auth/components/AuthPageLayout";
import { adminAuthApi } from "../api/adminAuthApi";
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

export function AdminDashboardPage() {
  return (
    <AdminLayout>
      <section className="admin-hero">
        <div>
          <h1>Quản trị AI Tutor</h1>
          <p>Phiên quản trị đã được xác thực bằng MFA. Chọn phân hệ cần quản lý bên dưới.</p>
        </div>
      </section>
      <section className="admin-overview-grid" aria-label="Các phân hệ quản trị">
        <Link className="admin-overview-card" to="/admin/users">
          <div className="admin-overview-card-head">
            <span className="admin-overview-icon" aria-hidden="true">
              <Users size={19} />
            </span>
            <h2>Tài khoản & Phân quyền</h2>
          </div>
          <p>Duyệt giáo viên chờ phê duyệt, phân vai trò và khóa/mở khóa tài khoản.</p>
        </Link>
        <Link className="admin-overview-card" to="/admin/curriculum">
          <div className="admin-overview-card-head">
            <span className="admin-overview-icon" aria-hidden="true">
              <BookOpen size={19} />
            </span>
            <h2>Chương trình học</h2>
          </div>
          <p>Quản lý Môn học, Chủ đề, Chuẩn đầu ra, Kỹ năng (tiên quyết) và Bài học.</p>
        </Link>
        <Link className="admin-overview-card" to="/admin/materials">
          <div className="admin-overview-card-head">
            <span className="admin-overview-icon" aria-hidden="true">
              <FileText size={19} />
            </span>
            <h2>Quản lý học liệu</h2>
          </div>
          <p>Soạn học liệu đa thành phần, gắn bài học/kỹ năng và phê duyệt phát hành.</p>
        </Link>
        <Link className="admin-overview-card" to="/admin/exercises">
          <div className="admin-overview-card-head">
            <span className="admin-overview-icon" aria-hidden="true">
              <Layers size={19} />
            </span>
            <h2>Ngân hàng bài tập</h2>
          </div>
          <p>Soạn bản nháp, xem lịch sử phiên bản, kiểm định đề/đáp án và nhân bản an toàn.</p>
        </Link>
        <Link className="admin-overview-card" to="/admin/errors">
          <div className="admin-overview-card-head">
            <span className="admin-overview-icon" aria-hidden="true">
              <AlertTriangle size={19} />
            </span>
            <h2>Danh mục lỗi & Ánh xạ kỹ năng</h2>
          </div>
          <p>Quản lý danh mục lỗi quan sát được và ánh xạ với từng kỹ năng chương trình.</p>
        </Link>
        <Link className="admin-overview-card" to="/admin/assessment-sets">
          <div className="admin-overview-card-head">
            <span className="admin-overview-icon" aria-hidden="true">
              <ClipboardCheck size={19} />
            </span>
            <h2>Quản lý bộ đề đánh giá</h2>
          </div>
          <p>Xem câu hỏi, nhân bản nháp, sắp xếp thứ tự, công bố và chọn bộ đề đang áp dụng.</p>
        </Link>
        <Link className="admin-overview-card" to="/admin/ai-tutor-config">
          <div className="admin-overview-card-head">
            <span className="admin-overview-icon" aria-hidden="true">
              <Bot size={19} />
            </span>
            <h2>Cấu hình AI Tutor</h2>
          </div>
          <p>Bật/tắt AI Tutor, giới hạn phạm vi kỹ năng, mức gợi ý, guardrail và tắt khẩn cấp.</p>
        </Link>
      </section>
      <section className="admin-panel">
        <AdminAssessmentSets />
      </section>
    </AdminLayout>
  );
}

export function AdminAssessmentSetsPage() {
  return (
    <AdminLayout>
      <section className="admin-panel">
        <AdminAssessmentSets />
      </section>
    </AdminLayout>
  );
}
