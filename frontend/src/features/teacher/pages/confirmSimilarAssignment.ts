import { ApiError } from "../../../api/client";

export class SimilarAssignmentConfirmationRequired extends Error {
  constructor(message: string, readonly retry: () => Promise<unknown>) {
    super(message);
    this.name = "SimilarAssignmentConfirmationRequired";
  }
}

export async function confirmSimilarAssignment<T>(submit: (confirmed: boolean) => Promise<T>): Promise<T> {
  try {
    return await submit(false);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 409
        || !error.message.startsWith("Có bài giao tương tự:")) throw error;
    throw new SimilarAssignmentConfirmationRequired(error.message, () => submit(true));
  }
}
