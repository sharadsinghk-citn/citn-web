interface ApiResponse<T> {
  data?: T;
  error?: string;
  message?: string;
}

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

async function handleResponse<T>(response: Response): Promise<ApiResponse<T>> {
  if (!response.ok) {
    const errorText = await response.text();
    throw new ApiError(response.status, errorText || 'API request failed');
  }

  try {
    const data = await response.json();
    return { data };
  } catch {
    return {};
  }
}

// 👇 Base URL defined directly here
const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

async function fetchWithAuth<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const token =
    typeof window !== "undefined"
      ? localStorage.getItem("teacher_token")
      : null;

  const headers = {
    "Content-Type": "application/json",
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  return handleResponse<T>(response);
}

// Dashboard API
export async function getDashboardStats() {
  return fetchWithAuth<any>("/teacher/dashboard/stats");
}

export async function getTeacherProfile() {
  return fetchWithAuth<any>("/teacher/profile");
}

// Courses API
export async function getAssignedCourses() {
  return fetchWithAuth<{ count: number; courses: any[] }>(
    "/teacher/my/courses"
  );
}

export async function getCourseStudents(courseId: number) {
  return fetchWithAuth<any[]>(
    `/teacher/courses/${courseId}/students`
  );
}

// Marks API
export async function upsertMarks(
  studentId: number,
  courseId: number,
  examId: number,
  marksData: {
    theory: number;
    practical: number;
    assignment: number;
    viva: number;
    percentage: string;
    grade?: string;
  }
) {
  return fetchWithAuth(
    `/teacher/marks/student/${studentId}/course/${courseId}/exam/${examId}`,
    {
      method: "POST",
      body: JSON.stringify(marksData),
    }
  );
}

// Resources API
export async function getCourseResources() {
  return fetchWithAuth<{ count: number; resources: any[] }>(
    "/teacher/my/resources"
  );
}

export async function uploadCourseResource(
  courseId: number,
  file: File,
  metadata?: { tags?: string[]; description?: string }
) {
  const formData = new FormData();
  formData.append("file", file);

  if (metadata?.tags) {
    formData.append("tags", metadata.tags.join(","));
  }

  if (metadata?.description) {
    formData.append("description", metadata.description);
  }

  const token = localStorage.getItem("teacher_token");

  const response = await fetch(
    `${BASE_URL}/teacher/upload/resource/${courseId}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    }
  );

  return handleResponse(response);
}

export async function deleteCourseResource(
  resourceId: number,
  courseId: number
) {
  return fetchWithAuth("/teacher/resource/delete", {
    method: "DELETE",
    body: JSON.stringify({ resourceId, courseId }),
  });
}

// Students API
export async function getEnrolledStudents() {
  return fetchWithAuth<{ count: number; students: any[] }>(
    "/teacher/mycourse/students"
  );
}

export async function getStudentDetails(studentId: number) {
  return fetchWithAuth<any>(`/teacher/students/${studentId}`);
}

// File upload helper
export async function uploadFile(
  endpoint: string,
  file: File,
  data?: Record<string, any>
) {
  const formData = new FormData();
  formData.append("file", file);

  if (data) {
    Object.entries(data).forEach(([key, value]) => {
      formData.append(key, value.toString());
    });
  }

  const token = localStorage.getItem("teacher_token");

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  return handleResponse(response);
}
