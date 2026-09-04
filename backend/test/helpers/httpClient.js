// Minimal fetch-based HTTP client for hitting the running test app, keeping
// the refresh-token cookie between calls where a test needs it.

export const createClient = (baseUrl) => {
  let cookie;

  const request = async (method, path, { body, token, withCookie = true } = {}) => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (withCookie && cookie) headers.Cookie = cookie;

    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const setCookie = res.headers.get('set-cookie');
    if (setCookie) cookie = setCookie;

    let json = null;
    const text = await res.text();
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = text;
      }
    }

    return { status: res.status, body: json, headers: res.headers };
  };

  // Multipart upload — deliberately separate from `request()` since a
  // FormData body needs fetch to set its own Content-Type (with boundary)
  // and must never be JSON.stringify'd.
  const postFile = async (path, { token, fieldName = 'file', filename, mimeType, buffer } = {}) => {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (cookie) headers.Cookie = cookie;

    const form = new FormData();
    form.append(fieldName, new Blob([buffer], { type: mimeType }), filename);

    const res = await fetch(`${baseUrl}${path}`, { method: 'POST', headers, body: form });

    let json = null;
    const text = await res.text();
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = text;
      }
    }

    return { status: res.status, body: json, headers: res.headers };
  };

  return {
    get: (path, opts) => request('GET', path, opts),
    post: (path, opts) => request('POST', path, opts),
    patch: (path, opts) => request('PATCH', path, opts),
    postFile,
    clearCookie: () => {
      cookie = undefined;
    },
  };
};
