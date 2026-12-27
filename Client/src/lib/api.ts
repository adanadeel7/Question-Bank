const API_URL = import.meta.env.VITE_API_URL as string;

let currentAccessToken: string | null = null;
let onTokenRefreshed: ((token: string, user: ApiUser) => void) | null = null;
let onAuthExpired: (() => void) | null = null;
let refreshInFlight: Promise<string | null> | null = null;

export function setAccessToken(token: string | null) {
  currentAccessToken = token;
}

export function setAuthCallbacks(callbacks: {
  onRefreshed: (token: string, user: ApiUser) => void;
  onExpired: () => void;
}) {
  onTokenRefreshed = callbacks.onRefreshed;
  onAuthExpired = callbacks.onExpired;
}

export interface ApiSubjectRequest {
  code: string;
  reason?: string;
  status: "pending" | "approved" | "rejected";
  requestedAt: string;
  reviewedAt?: string;
}

export interface ApiUser {
  id: string;
  name?: string;
  email: string;
  isEmailVerified: boolean;
  twoFactorEnabled: boolean;
  role: "student" | "admin";
  examSession?: string;
  subjects?: string[];
  onboardingCompleted?: boolean;
  subjectRequests?: ApiSubjectRequest[];
}

export class ApiError extends Error {
  status: number;
  errors?: unknown;

  constructor(message: string, status: number, errors?: unknown) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

async function tryRefreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${API_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: {
          "X-Requested-With": "fetch",
        },
      });
      if (!res.ok) {
        if (res.status === 401) {
          currentAccessToken = null;
          onAuthExpired?.();
        }
        return null;
      }
      const data = (await res.json()) as { accessToken: string; user: ApiUser };
      currentAccessToken = data.accessToken;
      onTokenRefreshed?.(data.accessToken, data.user);
      return data.accessToken;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  allowRetry = true,
): Promise<T> {
  const isFormData = options.body instanceof FormData;

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "X-Requested-With": "fetch",
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(currentAccessToken ? { Authorization: `Bearer ${currentAccessToken}` } : {}),
      ...options.headers,
    },
  });

  // Automatically refresh once on 401 for non-auth endpoints
  if (
    res.status === 401 &&
    allowRetry &&
    !path.startsWith("/auth/login") &&
    !path.startsWith("/auth/refresh") &&
    !path.startsWith("/auth/register")
  ) {
    const newToken = await tryRefreshAccessToken();
    if (newToken) {
      return request<T>(path, options, false);
    }
  }

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(data.message ?? "Something went wrong", res.status, data.errors);
  }

  return data as T;
}

export function registerRequest(body: { name: string; email: string; password: string }) {
  return request<{ message: string; user: Pick<ApiUser, "id" | "email" | "isEmailVerified"> }>(
    "/auth/register",
    { method: "POST", body: JSON.stringify(body) },
  );
}

export function loginRequest(body: { email: string; password: string }) {
  return request<{ message: string; accessToken: string; user: ApiUser }>("/auth/login", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

let initialRefreshInFlight: Promise<{ message: string; accessToken: string; user: ApiUser }> | null = null;

export function refreshRequest() {
  if (!initialRefreshInFlight) {
    initialRefreshInFlight = request<{ message: string; accessToken: string; user: ApiUser }>(
      "/auth/refresh",
      { method: "POST" },
      false,
    ).finally(() => {
      initialRefreshInFlight = null;
    });
  }
  return initialRefreshInFlight;
}

export function exchangeGoogleCodeRequest(code: string) {
  return request<{ message: string; accessToken: string; user: ApiUser }>(
    "/auth/google/exchange",
    { method: "POST", body: JSON.stringify({ code }) },
    false,
  );
}

export function logoutRequest() {
  return request<{ message: string }>("/auth/logout", { method: "POST" }, false);
}

export function verifyEmailRequest(token: string) {
  return request<{ message: string }>("/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}

export function resendVerificationRequest(email: string) {
  return request<{ message: string }>("/auth/resend-verification", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function forgotPasswordRequest(email: string) {
  return request<{ message: string }>("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function resetPasswordRequest(body: { token: string; password: string }) {
  return request<{ message: string }>("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateProfileRequest(body: {
  name?: string;
  examSession?: string;
  subjects?: string[];
  onboardingCompleted?: boolean;
}) {
  return request<{ message: string; user: ApiUser }>("/me", {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function deleteAccountRequest(body: { password?: string; confirmEmail?: string }) {
  return request<{ message: string }>("/me", {
    method: "DELETE",
    body: JSON.stringify(body),
  });
}

export type QuestionType = "structured" | "mcq";
export type McqOption = "A" | "B" | "C" | "D";

export interface ApiQuestion {
  _id: string;
  subject: string;
  code: number;
  paper?: number;
  year: number;
  session: string;
  variant: number;
  question_number: number;
  questionType?: QuestionType;
  correctOption?: McqOption;
  content: { url: string; publicId: string };
  marking_scheme?: { url: string; publicId: string } | null;
  text: string;
  topic: string;
  state: string;
  marks: number;
  attemptCount?: number;
  avgScorePct?: number | null;
}

export interface PublicCatalogTopic {
  slug: string;
  label?: string;
  count: number;
  minYear: number | null;
  maxYear: number | null;
}

export interface PublicCatalogPaper {
  paper: number;
  name: string;
  shortName: string;
  count: number;
  minYear: number | null;
  maxYear: number | null;
  topics: PublicCatalogTopic[];
}

export interface PublicCatalogSubject {
  code: number;
  name: string;
  count: number;
  minYear: number | null;
  maxYear: number | null;
  papers: PublicCatalogPaper[];
}

export interface PublicCatalogResponse {
  totalQuestions: number;
  subjects?: PublicCatalogSubject[];
  topics: PublicCatalogTopic[];
  sampleQuestion: ApiQuestion | null;
}

export function getPublicCatalogRequest() {
  return request<PublicCatalogResponse>("/questions/catalog", { method: "GET" }, false);
}

export interface GetQuestionsParams {
  code?: number;
  paper?: number;
  topics?: string[];
  sessions?: string[];
  variants?: string[];
  from?: number;
  to?: number;
  unseen?: boolean;
  bookmarked?: boolean;
  difficulty?: "easy" | "medium" | "hard" | "hardest";
  q?: string;
  state?: "cropped" | "tagged" | "reviewed" | "unreviewed";
  page?: number;
  limit?: number;
}

function buildQuestionQuery(params: GetQuestionsParams): string {
  const qs = new URLSearchParams();
  if (params.code !== undefined) qs.set("code", String(params.code));
  if (params.paper !== undefined) qs.set("paper", String(params.paper));
  params.topics?.forEach((t) => qs.append("topics", t));
  params.sessions?.forEach((s) => qs.append("sessions", s));
  params.variants?.forEach((v) => qs.append("variants", v));
  if (params.from !== undefined) qs.set("from", String(params.from));
  if (params.to !== undefined) qs.set("to", String(params.to));
  if (params.unseen !== undefined) qs.set("unseen", String(params.unseen));
  if (params.bookmarked !== undefined) qs.set("bookmarked", String(params.bookmarked));
  if (params.difficulty) qs.set("difficulty", params.difficulty);
  if (params.q && params.q.trim()) qs.set("q", params.q.trim());
  if (params.state !== undefined) qs.set("state", params.state);
  if (params.page !== undefined) qs.set("page", String(params.page));
  if (params.limit !== undefined) qs.set("limit", String(params.limit));
  return qs.toString();
}

export function getQuestionsRequest(params: GetQuestionsParams) {
  return request<{ message: string; questions: ApiQuestion[] }>(
    `/questions?${buildQuestionQuery(params)}`,
    { method: "GET" },
  );
}

export function getMistakeQuestionsRequest(params?: { code?: number; paper?: number; limit?: number }) {
  const qs = new URLSearchParams();
  if (params?.code !== undefined) qs.set("code", String(params.code));
  if (params?.paper !== undefined) qs.set("paper", String(params.paper));
  if (params?.limit !== undefined) qs.set("limit", String(params.limit));
  const query = qs.toString();
  return request<{ message: string; count: number; questions: ApiQuestion[] }>(
    `/questions/mistakes${query ? `?${query}` : ""}`,
    { method: "GET" },
  );
}

export function getMyBookmarksRequest() {
  return request<{ bookmarks: string[] }>("/me/bookmarks", { method: "GET" });
}

export function toggleBookmarkRequest(questionId: string) {
  return request<{ bookmarked: boolean; bookmarks: string[] }>(`/me/bookmarks/${questionId}`, {
    method: "POST",
  });
}

export interface AdminQuestionsResponse {
  message: string;
  questions: ApiQuestion[];
  total?: number;
  reviewedCount?: number;
  unreviewedCount?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
}

export function getAdminQuestionsRequest(params: GetQuestionsParams = {}) {
  const qs = buildQuestionQuery(params);
  return request<AdminQuestionsResponse>(
    `/admin/questions${qs ? `?${qs}` : ""}`,
    { method: "GET" },
  );
}

export function getAdminQuestionByIdRequest(id: string) {
  return request<{ message: string; question: ApiQuestion }>(`/admin/questions/${id}`, {
    method: "GET",
  });
}

export function getMarkingSchemeRequest(questionId: string) {
  return request<{
    message: string;
    questionType?: QuestionType;
    correctOption?: McqOption;
    marking_scheme: { url: string; publicId: string } | null;
    marks: number;
  }>(`/questions/${questionId}/marking-scheme`, { method: "GET" });
}

export function createAttemptRequest(body: {
  question: string;
  marksScored?: number;
  selectedOption?: McqOption;
  timeTaken: number;
}) {
  return request<{ message: string; attempt: { _id: string; marksScored: number; timeTaken: number } }>(
    "/attempts",
    { method: "POST", body: JSON.stringify(body) },
  );
}

export function createQuestionRequest(formData: FormData) {
  return request<{ message: string; question: ApiQuestion }>("/admin/questions", {
    method: "POST",
    body: formData,
  });
}

export function updateQuestionRequest(id: string, formData: FormData) {
  return request<{ message: string; question: ApiQuestion }>(`/admin/questions/${id}`, {
    method: "PUT",
    body: formData,
  });
}

export function deleteQuestionRequest(id: string) {
  return request<{ message: string }>(`/admin/questions/${id}`, {
    method: "DELETE",
  });
}

export function reviewQuestionRequest(id: string) {
  return request<{ message: string; question: ApiQuestion }>(`/admin/questions/${id}/review`, {
    method: "PATCH",
  });
}

export function reviewAllQuestionsRequest(body?: { code?: number; paper?: number }) {
  return request<{ message: string; approvedCount: number }>("/admin/questions/review-all", {
    method: "PATCH",
    body: JSON.stringify(body ?? {}),
  });
}

export interface ApiTopicStats {
  attempted: number;
  marksScored: number;
  marksPossible: number;
  timeTaken?: number;
}

export interface ApiDailyActivity {
  date: string;
  count: number;
  accuracyPct: number;
}

export interface ApiUserStats {
  topics: Record<string, ApiTopicStats>;
  totalAttempted: number;
  totalMarksScored: number;
  totalMarksPossible: number;
  totalTimeTaken?: number;
  dailyActivity?: ApiDailyActivity[];
}

export function getMyStatsRequest() {
  return request<{ message: string; stats: ApiUserStats }>("/me/stats", {
    method: "GET",
  });
}

export interface ApiHistoryEntry {
  _id: string;
  question: {
    _id: string;
    session: string;
    year: number;
    variant: number;
    question_number: number;
    topic: string;
    marks: number;
  } | null;
  marksScored: number;
  timeTaken: number;
  createdAt: string;
}

export function getHistoryRequest() {
  return request<{ message: string; history: ApiHistoryEntry[] }>("/history", {
    method: "GET",
  });
}

export interface AdminOverviewPaper {
  paper: number;
  name: string;
  shortName: string;
  total: number;
  reviewed: number;
  unreviewed: number;
}

export interface AdminOverviewSubject {
  code: number;
  name: string;
  total: number;
  reviewed: number;
  unreviewed: number;
  studentCount: number;
  papers: AdminOverviewPaper[];
}

export interface AdminOverviewResponse {
  questions: {
    total: number;
    reviewed: number;
    unreviewed: number;
  };
  subjects: AdminOverviewSubject[];
  users: {
    total: number;
    verified: number;
    unverified: number;
    admins: number;
    students: number;
    onboarded: number;
    googleAuth: number;
    newLast7Days: number;
    newLast30Days: number;
    activeLast7Days: number;
    pendingSubjectRequests?: number;
  };
  activity: {
    totalAttempts: number;
    attemptsLast7Days: number;
    avgAccuracyPct: number;
    dailyAttempts?: {
      date: string;
      count: number;
      uniqueUsers: number;
      avgAccuracyPct: number;
    }[];
    attemptsBySubject?: {
      code: number;
      name: string;
      count: number;
      avgAccuracyPct: number;
    }[];
  };
}

export function getAdminOverviewRequest() {
  return request<AdminOverviewResponse>("/admin/overview", { method: "GET" });
}

export interface AdminUserItem {
  _id: string;
  name: string;
  email: string;
  role: "student" | "admin";
  isEmailVerified: boolean;
  authProvider: "google" | "email";
  examSession: string;
  subjects: string[];
  onboardingCompleted: boolean;
  createdAt: string | null;
  attemptCount: number;
  accuracyPct: number | null;
  lastActiveAt: string | null;
}

export interface AdminUsersResponse {
  users: AdminUserItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function getAdminUsersRequest(params: {
  search?: string;
  role?: "student" | "admin";
  verified?: "true" | "false";
  page?: number;
  limit?: number;
} = {}) {
  const qs = new URLSearchParams();
  if (params.search) qs.set("search", params.search);
  if (params.role) qs.set("role", params.role);
  if (params.verified) qs.set("verified", params.verified);
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  const query = qs.toString();
  return request<AdminUsersResponse>(`/admin/users${query ? `?${query}` : ""}`, {
    method: "GET",
  });
}

export function updateAdminUserRoleRequest(id: string, role: "student" | "admin") {
  return request<{ message: string }>(`/admin/users/${id}/role`, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });
}

export function verifyAdminUserRequest(id: string) {
  return request<{ message: string }>(`/admin/users/${id}/verify`, {
    method: "PATCH",
  });
}

export function deleteAdminUserRequest(id: string) {
  return request<{ message: string }>(`/admin/users/${id}`, {
    method: "DELETE",
  });
}

export function requestSubjectAccessRequest(code: string, reason?: string) {
  return request<{ message: string; user: ApiUser }>("/me/subject-requests", {
    method: "POST",
    body: JSON.stringify({ code, reason }),
  });
}

export interface AdminSubjectRequestItem {
  userId: string;
  name: string;
  email: string;
  currentSubjects: string[];
  code: string;
  reason: string;
  requestedAt: string;
}

export function getAdminSubjectRequestsRequest() {
  return request<{ requests: AdminSubjectRequestItem[] }>("/admin/subject-requests", {
    method: "GET",
  });
}

export function resolveSubjectRequestRequest(
  userId: string,
  code: string,
  action: "approve" | "reject",
) {
  return request<{ message: string }>(`/admin/users/${userId}/subject-requests/${code}`, {
    method: "PATCH",
    body: JSON.stringify({ action }),
  });
}
