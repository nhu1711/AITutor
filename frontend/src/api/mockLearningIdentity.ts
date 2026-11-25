/**
 * Development-only identity supplied by the authenticated app shell to MSW.
 * The production backend must ignore this and derive the student from session.
 */
let mockStudentId: string | undefined = "mock-student";

export function setMockLearningStudentId(studentId: string | undefined) {
  mockStudentId = studentId;
}

export function getMockLearningStudentId() {
  return mockStudentId;
}
