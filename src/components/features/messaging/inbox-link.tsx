"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { messagingGet } from "@/modules/messaging/client";
import type { Inbox } from "@/modules/messaging/types";

/** Internal notifications only. No push/email permission prompt or delivery claim. */
export function InboxLink({ locale, label }: { locale: string; label: string }) {
  const link = useRef<HTMLAnchorElement>(null);
  const [count,setCount] = useState(0);
  useEffect(()=>{
    let alive=true;
    const controller = new AbortController();
    const load=async()=>{
      if(document.visibilityState === "hidden" || !link.current?.getClientRects().length) return;
      try { const data=await messagingGet<Pick<Inbox,"unread">>({op:"badge"},controller.signal);if(alive)setCount(data.unread); }
      catch { if(alive)setCount(0); }
    };
    void load();const timer=setInterval(load,30000);window.addEventListener("focus",load);
    return()=>{alive=false;controller.abort();clearInterval(timer);window.removeEventListener("focus",load);};
  },[]);
  return <Link ref={link} href={`/${locale}/messages`} className="mr-3 inline-flex min-h-10 items-center gap-2 rounded-xl border border-border px-3 text-xs font-bold" aria-label={`${label}${count?` (${count})`:""}`}>
    {label}{count>0?<span className="rounded-full bg-gold px-2 py-0.5 text-black">{count>99?"99+":count}</span>:null}
  </Link>;
}
