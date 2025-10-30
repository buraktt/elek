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

  // Attach auth_user id if present in localStorage (dev helper)
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("auth_user");
      const auth = stored ? JSON.parse(stored) : null;
      if (auth && auth._id) {
        headers["Authorization"] = `Bearer ${auth._id}`;
      }
    } catch (e) {
      // ignore JSON errors
    }
  }

  const mergedInit: RequestInit = {
    ...init,
    headers,
  };

  return fetch(input, mergedInit);
}
