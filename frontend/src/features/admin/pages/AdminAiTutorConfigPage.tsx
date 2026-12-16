import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../../components/ui/Button";
import { adminAiTutorConfigApi } from "../api/adminAiTutorConfigApi";
import { AdminLayout } from "../components/AdminLayout";
import {
  CurriculumFilterControls,
  useCurriculumFilter,
} from "../components/CurriculumFilterBar";

const STRATEGY_LABELS: Record<string, string> = {
  DIAGNOSTIC_QUESTION: "Câu hỏi chẩn đoán",
  GUIDING_QUESTION: "Câu hỏi gợi mở",
  FOCUSED_HINT: "Gợi ý tập trung",
  STEP_BY_STEP_SCAFFOLDING: "Hướng dẫn từng bước",
  CONCEPTUAL_EXPLANATION: "Giải thích khái niệm ngắn",
};

const DISABLE_MODE_LABELS: Record<string, string> = {
  NONE: "Đang bật",
  NORMAL_DISABLE: "Tắt thông thường",
  EMERGENCY_DISABLE: "Tắt khẩn cấp",
};

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Không thể thực hiện thao tác.";
}

export function AdminAiTutorConfigPage() {
  const queryClient = useQueryClient();

  const [enabled, setEnabled] = useState(false);
  const [allowedGradeIds, setAllowedGradeIds] = useState<number[]>([]);
  const [allowedTopicIds, setAllowedTopicIds] = useState<number[]>([]);
  const [allowedSkillCodes, setAllowedSkillCodes] = useState<string[]>(["NUM-01"]);
  const [maxSupportLevel, setMaxSupportLevel] = useState(3);
  const [allowedStrategies, setAllowedStrategies] = useState<string[]>([]);
  const [maxTurnsPerAttempt, setMaxTurnsPerAttempt] = useState(6);
  const [maxStudentMessageChars, setMaxStudentMessageChars] = useState(300);
  const [timeoutMs, setTimeoutMs] = useState(8000);
  const [allowApprovedHintFallback, setAllowApprovedHintFallback] = useState(true);
  const [changeSummary, setChangeSummary] = useState("");
  const [emergencyReason, setEmergencyReason] = useState("");

  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"config" | "monitoring" | "history">("config");
  const [tokenSort, setTokenSort] = useState<"desc" | "asc">("desc");
  const [revealUserNames, setRevealUserNames] = useState(false);
  const [skillSearch, setSkillSearch] = useState("");
  const scopeFilter = useCurriculumFilter();

  const currentQuery = useQuery({
    queryKey: ["admin", "ai-tutor-config", "current"],
    queryFn: () => adminAiTutorConfigApi.current(),
  });

  const historyQuery = useQuery({
    queryKey: ["admin", "ai-tutor-config", "history"],
    queryFn: () => adminAiTutorConfigApi.history(),
  });

  const metricsQuery = useQuery({
    queryKey: ["admin", "ai-tutor-config", "metrics"],
    queryFn: () => adminAiTutorConfigApi.metrics(),
  });

  const tokenUsageQuery = useQuery({
    queryKey: ["admin", "ai-tutor-config", "token-usage", tokenSort],
    queryFn: () => adminAiTutorConfigApi.tokenUsage(tokenSort, 50),
  });

  const activeConfig = currentQuery.data?.activeConfig;

  useEffect(() => {
    if (!activeConfig) return;
    setEnabled(activeConfig.enabled);
    setAllowedGradeIds(activeConfig.allowedGradeIds);
    setAllowedTopicIds(activeConfig.allowedTopicIds);
    setAllowedSkillCodes(activeConfig.allowedSkillCodes);
    setMaxSupportLevel(activeConfig.maxSupportLevel);
    setAllowedStrategies(activeConfig.allowedStrategies);
    setMaxTurnsPerAttempt(activeConfig.maxTurnsPerAttempt);
    setMaxStudentMessageChars(activeConfig.maxStudentMessageChars);
    setTimeoutMs(activeConfig.timeoutMs);
    setAllowApprovedHintFallback(activeConfig.allowApprovedHintFallback);
  }, [activeConfig]);

  function refreshAll() {
    queryClient.invalidateQueries({ queryKey: ["admin", "ai-tutor-config"] });
  }

  const updateMutation = useMutation({
    mutationFn: () => {
      if (!activeConfig) throw new Error("Chưa tải được cấu hình hiện tại.");
      return adminAiTutorConfigApi.update({
        expectedVersion: activeConfig.versionNumber,
        enabled,
        allowedGradeIds,
        allowedTopicIds,
        allowedSkillCodes,
        maxSupportLevel,
        allowedStrategies,
        maxTurnsPerAttempt,
        maxStudentMessageChars,
        timeoutMs,
        allowApprovedHintFallback,
        changeSummary: changeSummary.trim() || undefined,
      });
    },
    onSuccess: (saved) => {
      setNotice(`Đã kích hoạt phiên bản cấu hình mới v${saved.versionNumber}.`);
      setError("");
      setChangeSummary("");
      refreshAll();
    },
    onError: (reason) => setError(errorMessage(reason)),
  });

  const restoreMutation = useMutation({
    mutationFn: () => {
      if (!activeConfig) throw new Error("Chưa tải được cấu hình hiện tại.");
      return adminAiTutorConfigApi.restoreDefaults({
        expectedVersion: activeConfig.versionNumber,
        reason: "Khôi phục mặc định an toàn từ giao diện quản trị",
      });
    },
    onSuccess: (saved) => {
      setNotice(`Đã khôi phục cấu hình mặc định an toàn (v${saved.versionNumber}, AI đã tắt).`);
      setError("");
      refreshAll();
    },
    onError: (reason) => setError(errorMessage(reason)),
  });

  const emergencyMutation = useMutation({
    mutationFn: () => {
      if (!activeConfig) throw new Error("Chưa tải được cấu hình hiện tại.");
      return adminAiTutorConfigApi.emergencyDisable({
        expectedVersion: activeConfig.versionNumber,
        reason: emergencyReason.trim() || "Tắt khẩn cấp AI Tutor vì an toàn",
      });
    },
    onSuccess: (saved) => {
      setNotice(
        `Đã kích hoạt TẮT KHẨN CẤP (v${saved.versionNumber}). Mọi yêu cầu AI mới và đang xử lý sẽ bị chặn.`,
      );
      setError("");
      setEmergencyReason("");
      refreshAll();
    },
    onError: (reason) => setError(errorMessage(reason)),
  });

  function toggleNumber(list: number[], value: number, setter: (next: number[]) => void) {
    setter(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  }

  function toggleString(list: string[], value: string, setter: (next: string[]) => void) {
    setter(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  }

  const filteredScopeTopics = useMemo(() => {
    const list = currentQuery.data?.topics ?? [];
    return list.filter((topic) =>
      scopeFilter.matchesItem({
        topicIds: [topic.id],
        gradeIds: [topic.gradeId],
      }),
    );
  }, [currentQuery.data?.topics, scopeFilter]);

  const filteredScopeSkills = useMemo(() => {
    const list = currentQuery.data?.skills ?? [];
    const q = skillSearch.trim().toLowerCase();
    return list.filter((skill) => {
      if (
        !scopeFilter.matchesItem({
          skillIds: [skill.id],
          skillCodes: [skill.code],
          gradeIds: [skill.gradeId],
        })
      ) {
        return false;
      }
      if (!q) return true;
      return `${skill.code} ${skill.name}`.toLowerCase().includes(q);
    });
  }, [currentQuery.data?.skills, scopeFilter, skillSearch]);

  return (
    <AdminLayout>
      <section className="admin-hero">
        <h1>Cấu hình AI Tutor</h1>
      </section>

      {notice && (
        <p className="admin-notice" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="admin-notice admin-notice--error" role="alert">
          {error}
        </p>
      )}

      {currentQuery.isLoading && <p>Đang tải cấu hình AI Tutor…</p>}
      {currentQuery.isError && (
        <p className="admin-notice admin-notice--error" role="alert">
          {errorMessage(currentQuery.error)}
        </p>
      )}

      {currentQuery.data && activeConfig && (
        <>
          <section className="admin-kpi-grid" aria-label="Trạng thái cấu hình hiện hành">
            <div className={`admin-kpi ${activeConfig.emergencyDisabled ? "admin-kpi--highlight" : ""}`}>
              <strong>{activeConfig.enabled ? "Đang BẬT" : "Đang TẮT"}</strong>
              <span>{DISABLE_MODE_LABELS[activeConfig.disableMode] ?? activeConfig.disableMode}</span>
            </div>
            <div className="admin-kpi">
              <strong>v{activeConfig.versionNumber}</strong>
              <span>Phiên bản đang áp dụng</span>
            </div>
            <div className="admin-kpi">
              <strong>Cấp {activeConfig.maxSupportLevel}</strong>
              <span>Mức hỗ trợ tối đa</span>
            </div>
            <div className="admin-kpi">
              <strong>{activeConfig.allowedSkillCodes.length} kỹ năng</strong>
              <span>Phạm vi được bật</span>
            </div>
          </section>

          <nav className="admin-tabs" aria-label="Phân mục AI Tutor">
            <button
              type="button"
              className={`admin-tab ${activeTab === "config" ? "is-active" : ""}`}
              onClick={() => setActiveTab("config")}
            >
              Cấu hình &amp; Khẩn cấp
            </button>
            <button
              type="button"
              className={`admin-tab ${activeTab === "monitoring" ? "is-active" : ""}`}
              onClick={() => setActiveTab("monitoring")}
            >
              Giám sát &amp; Token AI
            </button>
            <button
              type="button"
              className={`admin-tab ${activeTab === "history" ? "is-active" : ""}`}
              onClick={() => setActiveTab("history")}
            >
              Lịch sử phiên bản ({historyQuery.data?.length ?? 0})
            </button>
          </nav>

          {/* Monitoring & Safety Metrics + Token Usage */}
          {activeTab === "monitoring" && (
            <>
          <section className="admin-panel" aria-label="Giám sát chất lượng và an toàn AI Tutor">
            <h2>Giám sát chất lượng &amp; an toàn AI Tutor</h2>
            {metricsQuery.isLoading ? (
              <p className="admin-muted">Đang tải số liệu giám sát…</p>
            ) : metricsQuery.isError ? (
              <p className="admin-notice admin-notice--error" role="alert">
                Chưa tải được số liệu giám sát AI Tutor ({errorMessage(metricsQuery.error)}).
              </p>
            ) : metricsQuery.data ? (
              <>
                <div className="admin-kpi-grid">
                  <div className="admin-kpi">
                    <strong>{metricsQuery.data.totalSessions}</strong>
                    <span>Tổng phiên AI</span>
                  </div>
                  <div className="admin-kpi">
                    <strong>{metricsQuery.data.aiGeneratedCount}</strong>
                    <span>Phản hồi AI hợp lệ</span>
                  </div>
                  <div className="admin-kpi">
                    <strong>
                      {metricsQuery.data.fallbackCount}
                      {metricsQuery.data.totalResponses > 0
                        ? ` (${Math.round(
                            (metricsQuery.data.fallbackCount / metricsQuery.data.totalResponses) *
                              100,
                          )}%)`
                        : ""}
                    </strong>
                    <span>Fallback gợi ý duyệt</span>
                  </div>
                  <div className="admin-kpi">
                    <strong>
                      {metricsQuery.data.safetyBlockedCount + metricsQuery.data.outOfScopeCount}
                    </strong>
                    <span>An toàn chặn / Ngoài phạm vi</span>
                  </div>
                  <div className="admin-kpi">
                    <strong>{metricsQuery.data.unavailableCount}</strong>
                    <span>Lượt AI lỗi / Không khả dụng</span>
                  </div>
                  <div className="admin-kpi">
                    <strong>{metricsQuery.data.avgLatencyMs} ms</strong>
                    <span>Độ trễ trung bình</span>
                  </div>
                </div>

                {metricsQuery.data.topSkills.length > 0 ? (
                  <div className="admin-table-wrap" style={{ marginTop: "14px" }}>
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Mã kỹ năng</th>
                          <th>Tên kỹ năng</th>
                          <th>Số phiên AI</th>
                          <th>Số lượt phản hồi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {metricsQuery.data.topSkills.map((item) => (
                          <tr key={item.skillCode}>
                            <td>
                              <span className="admin-pill admin-pill--code">{item.skillCode}</span>
                            </td>
                            <td>{item.skillName}</td>
                            <td>{item.sessionCount}</td>
                            <td>{item.interactionCount}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p style={{ marginTop: "10px", color: "#64748b", fontSize: "0.88rem" }}>
                    Chưa có phiên tương tác AI Tutor nào được ghi nhận.
                  </p>
                )}
              </>
            ) : null}
          </section>

          {/* Read-only Token Usage Analytics per User */}
          <section className="admin-panel" aria-label="Thống kê tiêu thụ Token AI theo người dùng">
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                marginBottom: "12px",
              }}
            >
              <h2 style={{ margin: 0, border: "none", paddingBottom: 0 }}>
                Tiêu thụ Token AI (Input / Output)
              </h2>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                <button
                  type="button"
                  className={tokenSort === "desc" ? "admin-btn-primary" : "admin-btn-secondary"}
                  onClick={() => setTokenSort("desc")}
                >
                  Dùng nhiều nhất
                </button>
                <button
                  type="button"
                  className={tokenSort === "asc" ? "admin-btn-primary" : "admin-btn-secondary"}
                  onClick={() => setTokenSort("asc")}
                >
                  Dùng ít nhất
                </button>
                <button
                  type="button"
                  className="admin-btn-secondary"
                  onClick={() => setRevealUserNames((v) => !v)}
                >
                  {revealUserNames ? "Ẩn tên" : "Hiện tên tài khoản"}
                </button>
              </div>
            </div>

            {tokenUsageQuery.isLoading ? (
              <p className="admin-muted">Đang tải thống kê token…</p>
            ) : tokenUsageQuery.isError ? (
              <p className="admin-notice admin-notice--error" role="alert">
                Chưa tải được thống kê token ({errorMessage(tokenUsageQuery.error)}).
              </p>
            ) : tokenUsageQuery.data ? (
              <>
                <div className="admin-kpi-grid">
                  <div className="admin-kpi">
                    <strong>{tokenUsageQuery.data.totalPromptTokens.toLocaleString("vi-VN")}</strong>
                    <span>Tổng Input Tokens</span>
                  </div>
                  <div className="admin-kpi">
                    <strong>{tokenUsageQuery.data.totalCandidateTokens.toLocaleString("vi-VN")}</strong>
                    <span>Tổng Output Tokens</span>
                  </div>
                  <div className="admin-kpi">
                    <strong>{tokenUsageQuery.data.totalTokens.toLocaleString("vi-VN")}</strong>
                    <span>Tổng Tokens đã dùng</span>
                  </div>
                  <div className="admin-kpi">
                    <strong>{tokenUsageQuery.data.activeAiUsers}</strong>
                    <span>Người dùng có phiên AI</span>
                  </div>
                </div>

                {tokenUsageQuery.data.users.length > 0 ? (
                  <div className="admin-table-wrap" style={{ marginTop: "14px" }}>
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Người dùng</th>
                          <th>Phiên AI</th>
                          <th>Lượt phản hồi</th>
                          <th>Input Tokens</th>
                          <th>Output Tokens</th>
                          <th>Tổng Tokens</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tokenUsageQuery.data.users.map((item, idx) => (
                          <tr key={item.userId}>
                            <td>{idx + 1}</td>
                            <td>
                              <strong>
                                {revealUserNames
                                  ? item.fullName || item.username || item.maskedLabel
                                  : item.maskedLabel}
                              </strong>
                              {revealUserNames && item.username ? (
                                <span className="admin-muted" style={{ marginLeft: "6px" }}>
                                  (@{item.username})
                                </span>
                              ) : null}
                            </td>
                            <td>{item.sessionCount}</td>
                            <td>{item.interactionCount}</td>
                            <td>{item.promptTokens.toLocaleString("vi-VN")}</td>
                            <td>{item.candidateTokens.toLocaleString("vi-VN")}</td>
                            <td>
                              <strong>{item.totalTokens.toLocaleString("vi-VN")}</strong>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="admin-muted" style={{ marginTop: "10px" }}>
                    Chưa có dữ liệu tiêu thụ token nào được ghi nhận.
                  </p>
                )}
              </>
            ) : null}
          </section>
            </>
          )}

          {activeTab === "config" && (
          <div className="admin-workspace-grid">
            <div className="admin-workspace-col">
              {/* Configuration Form */}
              <section className="admin-panel" aria-label="Biểu mẫu cập nhật cấu hình AI Tutor">
                <h2>Cập nhật cấu hình (sẽ tạo phiên bản v{activeConfig.versionNumber + 1})</h2>
                <form
                  className="admin-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    updateMutation.mutate();
                  }}
                >
                  <div className="admin-two-col">
                    <label className="admin-skill-option">
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={(e) => setEnabled(e.target.checked)}
                      />
                      <span>Bật AI Tutor cho yêu cầu Luyện tập mới</span>
                    </label>

                    <label className="admin-skill-option">
                      <input
                        type="checkbox"
                        checked={allowApprovedHintFallback}
                        onChange={(e) => setAllowApprovedHintFallback(e.target.checked)}
                      />
                      <span>Cho phép fallback về Gợi ý đã duyệt khi AI gặp lỗi</span>
                    </label>
                  </div>

                  <div className="admin-two-col">
                    <label>
                      <span>Mức hỗ trợ tối đa (1–3)</span>
                      <select
                        value={maxSupportLevel}
                        onChange={(e) => setMaxSupportLevel(Number(e.target.value))}
                      >
                        <option value={1}>Cấp 1 · Câu hỏi gợi mở</option>
                        <option value={2}>Cấp 2 · Gợi ý tập trung</option>
                        <option value={3}>Cấp 3 · Hướng dẫn từng bước</option>
                      </select>
                    </label>

                    <label>
                      <span>Số lượt hỏi tối đa / 1 bài tập (1–20)</span>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={maxTurnsPerAttempt}
                        onChange={(e) => setMaxTurnsPerAttempt(Number(e.target.value))}
                        required
                      />
                    </label>
                  </div>

                  <div className="admin-two-col">
                    <label>
                      <span>Độ dài tối đa tin nhắn học sinh (50–1000 ký tự)</span>
                      <input
                        type="number"
                        min={50}
                        max={1000}
                        value={maxStudentMessageChars}
                        onChange={(e) => setMaxStudentMessageChars(Number(e.target.value))}
                        required
                      />
                    </label>

                    <label>
                      <span>Timeout gọi AI Provider (1000–30000 ms)</span>
                      <input
                        type="number"
                        min={1000}
                        max={30000}
                        step={500}
                        value={timeoutMs}
                        onChange={(e) => setTimeoutMs(Number(e.target.value))}
                        required
                      />
                    </label>
                  </div>

                  {/* Tutoring Strategies */}
                  <div className="admin-skill-picker">
                    <strong>Chiến lược sư phạm được phép ({allowedStrategies.length})</strong>
                    <div className="admin-skill-picker-grid">
                      {currentQuery.data.supportedStrategies.map((strategy) => {
                        const checked = allowedStrategies.includes(strategy);
                        return (
                          <label
                            key={strategy}
                            className={`admin-skill-option ${checked ? "is-checked" : ""}`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                toggleString(allowedStrategies, strategy, setAllowedStrategies)
                              }
                            />
                            <span>{STRATEGY_LABELS[strategy] ?? strategy}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* Knowledge Scope: Grades, Topics, Skills (Multi-subject & multi-grade ready) */}
                  <div className="admin-skill-picker">
                    <div className="admin-error-card-head">
                      <strong>
                        Phạm vi Khối lớp ({allowedGradeIds.length}/{currentQuery.data.grades.length})
                      </strong>
                      <div className="admin-inline-actions">
                        <button
                          type="button"
                          className="admin-btn-secondary"
                          onClick={() =>
                            setAllowedGradeIds(currentQuery.data.grades.map((g) => g.id))
                          }
                        >
                          Chọn tất cả
                        </button>
                        <button
                          type="button"
                          className="admin-btn-secondary"
                          onClick={() => setAllowedGradeIds([])}
                        >
                          Bỏ chọn
                        </button>
                      </div>
                    </div>
                    <div className="admin-skill-picker-grid">
                      {currentQuery.data.grades.map((grade) => {
                        const checked = allowedGradeIds.includes(grade.id);
                        return (
                          <label
                            key={grade.id}
                            className={`admin-skill-option ${checked ? "is-checked" : ""}`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                toggleNumber(allowedGradeIds, grade.id, setAllowedGradeIds)
                              }
                            />
                            <span>{grade.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {scopeFilter.overview && (
                    <div
                      className="admin-filter-bar"
                      aria-label="Lọc phạm vi chủ đề và kỹ năng theo môn và khối lớp"
                    >
                      <CurriculumFilterControls filter={scopeFilter} showSkill={false} />
                    </div>
                  )}

                  <div className="admin-skill-picker">
                    <div className="admin-error-card-head">
                      <strong>
                        Phạm vi Chủ đề ({allowedTopicIds.length} đã chọn · để trống = tất cả)
                      </strong>
                      <div className="admin-inline-actions">
                        <button
                          type="button"
                          className="admin-btn-secondary"
                          onClick={() => {
                            const next = new Set(allowedTopicIds);
                            for (const t of filteredScopeTopics) next.add(t.id);
                            setAllowedTopicIds(Array.from(next));
                          }}
                        >
                          Chọn đang lọc ({filteredScopeTopics.length})
                        </button>
                        <button
                          type="button"
                          className="admin-btn-secondary"
                          onClick={() => {
                            const removeSet = new Set(filteredScopeTopics.map((t) => t.id));
                            setAllowedTopicIds(allowedTopicIds.filter((id) => !removeSet.has(id)));
                          }}
                        >
                          Bỏ đang lọc
                        </button>
                      </div>
                    </div>
                    <div className="admin-skill-picker-grid">
                      {filteredScopeTopics.map((topic) => {
                        const checked = allowedTopicIds.includes(topic.id);
                        return (
                          <label
                            key={topic.id}
                            className={`admin-skill-option ${checked ? "is-checked" : ""}`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                toggleNumber(allowedTopicIds, topic.id, setAllowedTopicIds)
                              }
                            />
                            <span>
                              {topic.code} · {topic.name}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="admin-skill-picker">
                    <div className="admin-error-card-head">
                      <strong>
                        Phạm vi Kỹ năng được bật ({allowedSkillCodes.length}/
                        {currentQuery.data.skills.length})
                      </strong>
                      <div className="admin-inline-actions">
                        <button
                          type="button"
                          className="admin-btn-secondary"
                          onClick={() => {
                            const next = new Set(allowedSkillCodes);
                            for (const s of filteredScopeSkills) next.add(s.code);
                            setAllowedSkillCodes(Array.from(next));
                          }}
                        >
                          Bật đang lọc ({filteredScopeSkills.length})
                        </button>
                        <button
                          type="button"
                          className="admin-btn-secondary"
                          onClick={() => {
                            const removeSet = new Set(filteredScopeSkills.map((s) => s.code));
                            setAllowedSkillCodes(
                              allowedSkillCodes.filter((code) => !removeSet.has(code)),
                            );
                          }}
                        >
                          Tắt đang lọc
                        </button>
                      </div>
                    </div>
                    <input
                      type="search"
                      aria-label="Tìm kỹ năng bật AI Tutor"
                      placeholder="Tìm mã hoặc tên kỹ năng (VD: NUM-01, phép cộng)…"
                      value={skillSearch}
                      onChange={(e) => setSkillSearch(e.target.value)}
                    />
                    <div className="admin-skill-picker-grid">
                      {filteredScopeSkills.map((skill) => {
                        const checked = allowedSkillCodes.includes(skill.code);
                        return (
                          <label
                            key={skill.id}
                            className={`admin-skill-option ${checked ? "is-checked" : ""}`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                toggleString(allowedSkillCodes, skill.code, setAllowedSkillCodes)
                              }
                            />
                            <span>
                              {skill.code} · {skill.name}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <label>
                    <span>Tóm tắt thay đổi (ghi lịch sử phiên bản)</span>
                    <input
                      value={changeSummary}
                      onChange={(e) => setChangeSummary(e.target.value)}
                      placeholder="VD: Bật AI Tutor thử nghiệm cho kỹ năng NUM-01"
                    />
                  </label>

                  <div>
                    <Button type="submit" disabled={updateMutation.isPending}>
                      Lưu thành phiên bản mới (v{activeConfig.versionNumber + 1})
                    </Button>
                  </div>
                </form>
              </section>
            </div>

            <div className="admin-workspace-col">
              {/* Emergency Disable */}
              <section
                className="admin-panel admin-panel--danger"
                aria-label="Tắt khẩn cấp AI Tutor"
              >
                <h2>Kiểm soát khẩn cấp</h2>
                <p>
                  Tắt khẩn cấp tạo ngay phiên bản mới ở trạng thái tắt và chặn cả các phản hồi đang
                  xử lý.
                </p>
                <div className="admin-form">
                  <label>
                    <span>Lý do tắt khẩn cấp</span>
                    <input
                      value={emergencyReason}
                      onChange={(e) => setEmergencyReason(e.target.value)}
                      placeholder="VD: Phát hiện phản hồi ngoài phạm vi"
                    />
                  </label>
                  <div className="admin-inline-actions">
                    <button
                      type="button"
                      className="admin-btn-reject"
                      disabled={emergencyMutation.isPending}
                      onClick={() => emergencyMutation.mutate()}
                    >
                      Tắt khẩn cấp AI Tutor
                    </button>
                    <button
                      type="button"
                      className="admin-btn-secondary"
                      disabled={restoreMutation.isPending}
                      onClick={() => restoreMutation.mutate()}
                    >
                      Khôi phục mặc định an toàn
                    </button>
                  </div>
                </div>
              </section>

              {/* Mandatory Guardrails (read-only) */}
              <section className="admin-panel" aria-label="Guardrail an toàn bắt buộc">
                <h2>Guardrail bảo mật cốt lõi</h2>
                <div className="admin-error-list">
                  {currentQuery.data.mandatoryGuardrails.map((guard) => (
                    <div key={guard.code} className="admin-error-card">
                      <div className="admin-error-title">
                        <span className="admin-pill admin-pill--code">{guard.code}</span>
                        <h3>{guard.title}</h3>
                        <p>{guard.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
          )}

          {/* Version History */}
          {activeTab === "history" && (
          <section className="admin-panel" aria-label="Lịch sử phiên bản cấu hình">
            <h2>Lịch sử phiên bản cấu hình ({historyQuery.data?.length ?? 0})</h2>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Phiên bản</th>
                    <th>Trạng thái</th>
                    <th>Phạm vi kỹ năng</th>
                    <th>Mức hỗ trợ</th>
                    <th>Ghi chú thay đổi</th>
                    <th>Người cập nhật</th>
                  </tr>
                </thead>
                <tbody>
                  {(historyQuery.data ?? []).map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>v{item.versionNumber}</strong>{" "}
                        {item.active && (
                          <span className="admin-pill admin-pill--approved">Đang áp dụng</span>
                        )}
                      </td>
                      <td>
                        <span
                          className={
                            item.enabled
                              ? "admin-pill admin-pill--approved"
                              : item.disableMode === "EMERGENCY_DISABLE"
                                ? "admin-pill admin-pill--rejected"
                                : "admin-pill admin-pill--neutral"
                          }
                        >
                          {DISABLE_MODE_LABELS[item.disableMode] ?? item.disableMode}
                        </span>
                      </td>
                      <td>{item.allowedSkillCodes.join(", ")}</td>
                      <td>
                        Cấp {item.maxSupportLevel} · {item.maxTurnsPerAttempt} lượt
                      </td>
                      <td>{item.changeSummary ?? "—"}</td>
                      <td>{item.updatedByEmail ?? "Hệ thống"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          )}
        </>
      )}
    </AdminLayout>
  );
}
