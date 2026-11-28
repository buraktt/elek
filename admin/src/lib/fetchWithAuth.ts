export async function fetchWithAuth(input: RequestInfo, init?: RequestInit) {
  const headers: Record<string, string> = {};

  // Preserve existing headers from init
  if (init?.headers) {
    if (init.headers instanceof Headers) {
      init.headers.forEach((v, k) => (headers[k] = v));
    } else if (Array.isArray(init.headers)) {
      (init.headers as [string, string][]).forEach(
        ([k, v]) => (headers[k] = v)
      );
    } else {
      Object.assign(headers, init.headers as Record<string, string>);
    }
  }

  // Cookies are automatically sent by the browser, no need to manually add auth headers

  const mergedInit: RequestInit = {
    ...init,
    headers,
  };

  const response = await fetch(input, mergedInit);

  // If we get a 401, clear stored auth data
  if (response.status === 401) {
    if (typeof window !== "undefined") {
      localStorage.removeItem("current_user");
      // Dispatch custom event to notify AuthContext of session expiry
      window.dispatchEvent(new CustomEvent("auth:session-expired"));
    }
  }

  return response;
}
