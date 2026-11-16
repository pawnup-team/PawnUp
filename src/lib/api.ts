export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export interface Participant {
  id: string;
  is_guest: boolean;
  username: string | null;
}

export interface TokenResponse {
  access_token: string;
  participant: Participant;
}

export class ApiError extends Error {
  constructor(
    public status: number, // 0 = the server could not be reached
    message: string
  ) {
    super(message);
  }
}

interface RequestOptions {
  method?: "GET" | "POST";
  body?: unknown;
  token?: string | null;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

// FastAPI sends {detail: "text"} or, for validation errors, {detail: [{msg}, ...]}.
const messageFrom = (data: unknown, fallback: string): string => {
  const detail = (data as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && typeof detail[0]?.msg === "string")
    return detail[0].msg;
  return fallback;
};

export async function apiRequest<T>(
  path: string,
  {
    method = "GET",
    body,
    token,
    baseUrl = API_URL,
    fetchImpl = fetch,
  }: RequestOptions = {}
): Promise<T> {
  let response: Response;
  try {
    response = await fetchImpl(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Try again in a moment.");
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      response.status,
      messageFrom(data, `Request failed (${response.status})`)
    );
  }
  return data as T;
}

export const register = (username: string, password: string) =>
  apiRequest<TokenResponse>("/auth/register", {
    method: "POST",
    body: { username, password },
  });

export const login = (username: string, password: string) =>
  apiRequest<TokenResponse>("/auth/login", {
    method: "POST",
    body: { username, password },
  });

export const playAsGuest = () =>
  apiRequest<TokenResponse>("/auth/guest", { method: "POST" });

export const fetchMe = (token: string) =>
  apiRequest<Participant>("/auth/me", { token });

export const pingHealth = (fetchImpl: typeof fetch = fetch): Promise<boolean> =>
  fetchImpl(`${API_URL}/health`)
    .then((r) => r.ok)
    .catch(() => false);
