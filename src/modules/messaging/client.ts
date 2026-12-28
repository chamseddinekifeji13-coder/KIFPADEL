export async function messagingGet<T>(params: Record<string, string>, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`/api/messaging?${new URLSearchParams(params)}`, { cache: "no-store", signal });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? "MSG_UNAVAILABLE");
  return json.data as T;
}
export async function messagingWrite<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch("/api/messaging", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? "MSG_UNAVAILABLE");
  return json.data as T;
}
