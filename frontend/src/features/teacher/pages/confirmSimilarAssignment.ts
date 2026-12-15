import { ApiError } from "../../../api/client";

export async function confirmSimilarAssignment<T>(submit: (confirmed: boolean) => Promise<T>): Promise<T> {
  try {
    return await submit(false);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 409
        || !error.message.startsWith("Có bài giao tương tự:")) throw error;
    if (!window.confirm(`${error.message}\n\nBạn vẫn muốn giao bài này?`)) {
      throw new Error("Đã hủy giao bài. Không có bài mới được tạo.");
    }
    return submit(true);
  }
}
