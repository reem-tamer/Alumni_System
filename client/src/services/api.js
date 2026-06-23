const API_BASE = "/api/v1";

let isRefreshing = false;
let refreshPromise = null;

function shouldAttemptRefresh(endpoint, token) {
  if (!token) return false;
  return !/^\/auth\/(login|register|logout|refresh)$/.test(endpoint);
}

async function refreshAccessToken() {
  const refreshToken = localStorage.getItem("refreshToken");
  if (!refreshToken) throw new Error("No refresh token");

  const res = await fetch(`${API_BASE}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });

  if (!res.ok) {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    throw new Error("Session expired");
  }

  const data = await res.json();
  const newToken = data.data?.accessToken;
  if (!newToken) throw new Error("No access token in refresh response");
  localStorage.setItem("accessToken", newToken);
  return newToken;
}

async function request(endpoint, options = {}) {
  const { isFormData, _isRetry, ...fetchOptions } = options;
  const url = `${API_BASE}${endpoint}`;

  const headers = {};
  if (!isFormData) headers["Content-Type"] = "application/json";

  const token = localStorage.getItem("accessToken");
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const response = await fetch(url, { headers, ...fetchOptions });

  if (response.status === 401 && !_isRetry && shouldAttemptRefresh(endpoint, token)) {
    try {
      if (!isRefreshing) {
        isRefreshing = true;
        refreshPromise = refreshAccessToken().finally(() => {
          isRefreshing = false;
          refreshPromise = null;
        });
      }
      await refreshPromise;
      return request(endpoint, { ...options, _isRetry: true });
    } catch {
      throw new Error("Session expired. Please log in again.");
    }
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error?.message || response.statusText);
  }

  return response.json();
}

export const api = {
  get: (endpoint) => request(endpoint),
  post: (endpoint, data) =>
    request(endpoint, { method: "POST", body: JSON.stringify(data) }),
  postForm: (endpoint, formData) =>
    request(endpoint, { method: "POST", body: formData, isFormData: true }),
  patch: (endpoint, data) =>
    request(endpoint, { method: "PATCH", body: JSON.stringify(data) }),
  put: (endpoint, data) =>
    request(endpoint, { method: "PUT", body: JSON.stringify(data) }),
  delete: (endpoint) => request(endpoint, { method: "DELETE" }),
};
