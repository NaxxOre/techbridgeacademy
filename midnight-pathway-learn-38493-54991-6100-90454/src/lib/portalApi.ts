export type CertificateRecord = {
  id: string;
  user_id: string;
  course_id: string;
  course_name: string;
  user_name: string | null;
  issue_date: string;
  image_path: string | null;
  image_url: string | null;
  issued_by: string | null;
  signed_url: string | null;
};

type CertificateScope = "student" | "admin";
type StudentCourseStatus = {
  isEnrolled: boolean;
  paymentStatus: string | null;
  enrollmentStatus: string | null;
};

const STATUS_CACHE_TTL_MS = 10_000;
const studentStatusCache = new Map<string, { expiresAt: number; value: StudentCourseStatus }>();
const pendingStudentStatusRequests = new Map<string, Promise<StudentCourseStatus>>();

function buildQuery(params: Record<string, string>) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value) search.set(key, value);
  });
  return search.toString();
}

async function readJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  if (!text) return {} as T;

  const contentType = response.headers.get("content-type") || "";
  const looksLikeHtml = text.trim().startsWith("<!DOCTYPE") || text.trim().startsWith("<html");

  if (!contentType.includes("application/json") || looksLikeHtml) {
    throw new Error(
      looksLikeHtml
        ? "The API returned HTML instead of JSON. Use `vercel dev` locally so `/api/*` routes are available."
        : `Unexpected API response: ${text.slice(0, 160)}`
    );
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`Invalid JSON response: ${text.slice(0, 160)}`);
  }
}

export async function fetchCertificates(params: {
  scope: CertificateScope;
  userId: string;
  userEmail: string;
}) {
  const response = await fetch(
    `/api/certificates?${buildQuery({
      scope: params.scope,
      userId: params.userId,
      userEmail: params.userEmail,
    })}`
  );

  const body = await readJson<{ ok?: boolean; certificates?: CertificateRecord[]; error?: string }>(response);

  if (!response.ok || !body.ok) {
    throw new Error(body.error || "Failed to load certificates");
  }

  return body.certificates || [];
}

export async function issueCertificateViaApi(params: {
  actorId: string;
  actorEmail: string;
  targetUserId: string;
  targetUserName: string;
  courseId: string;
  courseName: string;
  file: File;
}) {
  const formData = new FormData();
  formData.set("actorId", params.actorId);
  formData.set("actorEmail", params.actorEmail);
  formData.set("targetUserId", params.targetUserId);
  formData.set("targetUserName", params.targetUserName);
  formData.set("courseId", params.courseId);
  formData.set("courseName", params.courseName);
  formData.set("file", params.file);

  const response = await fetch("/api/certificates", {
    method: "POST",
    body: formData,
  });

  const body = await readJson<{ ok?: boolean; certificate?: CertificateRecord; error?: string }>(response);
  if (!response.ok || !body.ok || !body.certificate) {
    throw new Error(body.error || "Failed to issue certificate");
  }

  return body.certificate;
}

export async function fetchStudentCourseStatus(params: {
  courseId: string;
  userId: string;
  userEmail: string;
  force?: boolean;
}) {
  const cacheKey = `${params.userId}:${params.userEmail}:${params.courseId}`;

  if (!params.force) {
    const cached = studentStatusCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    const pendingRequest = pendingStudentStatusRequests.get(cacheKey);
    if (pendingRequest) {
      return pendingRequest;
    }
  }

  const requestPromise = (async () => {
    const response = await fetch(
      `/api/student-status?${buildQuery({
        courseId: params.courseId,
        userId: params.userId,
        userEmail: params.userEmail,
      })}`
    );

    const body = await readJson<{
      ok?: boolean;
      isEnrolled?: boolean;
      paymentStatus?: string | null;
      enrollmentStatus?: string | null;
      error?: string;
    }>(response);

    if (!response.ok || !body.ok) {
      throw new Error(body.error || "Failed to load course status");
    }

    const value = {
      isEnrolled: !!body.isEnrolled,
      paymentStatus: body.paymentStatus ?? null,
      enrollmentStatus: body.enrollmentStatus ?? null,
    };

    studentStatusCache.set(cacheKey, {
      expiresAt: Date.now() + STATUS_CACHE_TTL_MS,
      value,
    });

    return value;
  })().finally(() => {
    pendingStudentStatusRequests.delete(cacheKey);
  });

  pendingStudentStatusRequests.set(cacheKey, requestPromise);
  return requestPromise;
}
