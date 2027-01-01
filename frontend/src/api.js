export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") || "http://localhost:8000";

const TOKEN_STORAGE_KEY = "tia_access_token";
const USER_STORAGE_KEY = "tia_user_session";

export function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getStoredSession() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSession({ access_token, role, org_id, email, bank_id }) {
  if (access_token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, access_token);
  }
  const session = {
    role: role || "engineer",
    org_id: org_id ?? null,
    email: email || "",
    bank_id: bank_id || null,
  };
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
}

export function decodeJwtPayload(token) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      `Cannot reach backend at ${API_BASE_URL}. Ensure the FastAPI service is running.`,
      0
    );
  }

  let data = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  } else {
    const text = await response.text();
    data = text ? { detail: text } : null;
  }

  if (!response.ok) {
    const message =
      (data && (data.detail || data.message)) ||
      `Request failed with status ${response.status}`;
    if (response.status === 401 && path !== "/api/auth/login" && path !== "/api/auth/register-org") {
      window.dispatchEvent(new CustomEvent("tia:unauthorized"));
    }
    throw new ApiError(message, response.status, data);
  }

  return data;
}

export const api = {
  // Auth
  login: async ({ email, password }) => {
    const res = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    const decoded = decodeJwtPayload(res.access_token);
    saveSession({
      access_token: res.access_token,
      role: res.role,
      org_id: res.org_id,
      email: decoded?.email || email,
    });
    return res;
  },

  registerOrg: async ({ org_name, email, password }) => {
    const res = await request("/api/auth/register-org", {
      method: "POST",
      body: JSON.stringify({ org_name, email, password }),
    });
    saveSession({
      access_token: res.access_token,
      role: res.role,
      org_id: res.org_id,
      bank_id: res.bank_id,
      email,
    });
    return res;
  },

  // Organization Settings
  getOrgSettings: () => request("/api/org/settings"),

  updateOrgSettings: ({ bot_name, system_prompt, warn_threshold_usd }) =>
    request("/api/org/settings", {
      method: "PUT",
      body: JSON.stringify({ bot_name, system_prompt, warn_threshold_usd }),
    }),

  // Virtual Keys
  listKeys: () => request("/api/keys"),

  createKey: ({ engineer_label, monthly_cap_usd }) =>
    request("/api/keys", {
      method: "POST",
      body: JSON.stringify({ engineer_label, monthly_cap_usd }),
    }),

  toggleKey: (id) =>
    request(`/api/keys/${id}/toggle`, {
      method: "PATCH",
    }),

  // Pre-Flight & Chat Execution
  preflight: ({ prompt, requested_model = "openai/gpt-oss-120b" }) =>
    request("/api/preflight", {
      method: "POST",
      body: JSON.stringify({ prompt, requested_model }),
    }),

  executeChat: ({ prompt, requested_model, selected_model, virtual_key_id }) => {
    const payload = { prompt, requested_model, selected_model };
    if (virtual_key_id) {
      payload.virtual_key_id = virtual_key_id;
    }
    return request("/api/chat/execute", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  sendFeedback: (logId, { outcome }) =>
    request(`/api/chat/${logId}/feedback`, {
      method: "POST",
      body: JSON.stringify({ outcome }),
    }),

  // Analytics & Memory
  getAnalyticsSummary: () => request("/api/analytics/summary"),

  getMemoryLogs: () => request("/api/memory/logs"),

  triggerReflect: () =>
    request("/api/org/reflect", {
      method: "POST",
    }),
};
