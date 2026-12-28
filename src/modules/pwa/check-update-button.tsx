"use client";

import { useEffect, useState } from "react";
import { CHECK_UPDATE_EVENT, UPDATE_STATUS_EVENT, type UpdateStatus } from "@/lib/pwa/update-policy";

export function CheckUpdateButton({ labels: l }: { labels: Record<string,string> }) {
  const [status,setStatus] = useState<UpdateStatus | null>(null);
  useEffect(() => {
    const update = (event: Event) => setStatus((event as CustomEvent<UpdateStatus>).detail);
    window.addEventListener(UPDATE_STATUS_EVENT, update);
    return () => window.removeEventListener(UPDATE_STATUS_EVENT, update);
  }, []);
  return <div className="space-y-2">
    <button type="button" disabled={status === "checking"} className="min-h-11 rounded-xl border border-border px-4 text-sm font-bold disabled:opacity-50" onClick={() => {
      window.dispatchEvent(new Event(CHECK_UPDATE_EVENT));
    }}>{l.appUpdateCheck}</button>
    <p role="status" className="text-xs">{status ? l[`appUpdateStatus_${status}`] : ""}</p>
  </div>;
}
