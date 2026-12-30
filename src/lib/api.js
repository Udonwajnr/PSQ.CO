/** Reads from our own API in the browser. Throws unless the answer is a success. */
export async function getJson(path, { signal } = {}) {
  const response = await fetch(path, { signal, headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`${path.split("?")[0]} answered ${response.status}`);
  return (await response.json()).data;
}

/** A failure the server described. `fields` maps a field name to its message. */
export class ApiError extends Error {
  constructor(status, { code, message, details = [] } = {}) {
    super(message ?? "Something went wrong on our side. Try again.");
    this.status = status;
    this.code = code;
    this.fields = Object.fromEntries(details.map(({ field, message: text }) => [field, text]));
  }
}

/** Sends a change to our own API. Throws an ApiError whose message can be shown as it is. */
export const sendJson = (path, { method = "POST", body } = {}) =>
  send(path, {
    method,
    headers: { accept: "application/json", ...(body ? { "content-type": "application/json" } : {}) },
    body: body && JSON.stringify(body),
  });

/** The file is the whole body. */
export const sendFile = (path, file) =>
  send(path, {
    method: "PUT",
    headers: { accept: "application/json", "content-type": file.type },
    body: file,
  });

async function send(path, options) {
  let response;
  try {
    response = await fetch(path, options);
  } catch {
    throw new ApiError(0, { message: "The connection was lost. Check it, then try again." });
  }
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, answer.error);
  return answer.data;
}
