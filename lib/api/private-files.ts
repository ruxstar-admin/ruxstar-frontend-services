import { API_URL, ApiError, type ApiErrorBody } from "./client";

// Files the API sends or takes as raw bytes, after checking who is asking. The spec has no JSON body for them.

async function failure(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as { error?: ApiErrorBody } | null;
  if (body?.error) return new ApiError(response.status, body.error.code, body.error.message, body.error.details);
  return new ApiError(response.status, "INTERNAL", "Something went wrong on our side.");
}

export async function readPrivateFile(path: string, { download = false } = {}): Promise<Blob> {
  try {
    const response = await fetch(`${API_URL}${path}${download ? "?download=1" : ""}`, {
      credentials: "include",
      headers: { "X-Client": "web" },
      cache: "no-store",
    });
    if (!response.ok) throw await failure(response);
    return await response.blob();
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(0, "NETWORK", "The file didn't arrive. Check your connection and try again.");
  }
}

export async function sendPrivateFile<T>(path: string, file: File, key: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: "POST",
      credentials: "include",
      headers: {
        "X-Client": "web",
        "Content-Type": file.type,
        // The API keeps these characters as they are; headers can't carry others.
        "X-File-Name": file.name.replace(/[^\w.\- ()]/g, "_"),
        "Idempotency-Key": key,
      },
      body: file,
    });
  } catch {
    throw new ApiError(0, "NETWORK", "The upload stopped. Check your connection and try again.");
  }
  if (!response.ok) throw await failure(response);
  return ((await response.json()) as { data: T }).data;
}

/** Saves bytes already in the browser as a file. */
export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
