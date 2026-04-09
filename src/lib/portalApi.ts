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
  return JSON.parse(text) as T;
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
}) {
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

  return {
    isEnrolled: !!body.isEnrolled,
    paymentStatus: body.paymentStatus ?? null,
    enrollmentStatus: body.enrollmentStatus ?? null,
  };
}
