"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Share, SquarePlus, Smartphone, Copy, X } from "lucide-react";
import type { PwaInstallLabels } from "@/components/features/pwa/pwa-install-panel";
import { iosInstallAddress, iosInstallContext } from "@/lib/pwa/platform";

export function IosInstallGuide({ open, onClose, labels: l }: {
  open: boolean; onClose: () => void; labels: PwaInstallLabels;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const address = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const [copyState,setCopyState] = useState<"idle"|"copied"|"failed">("idle");
  const [link,setLink] = useState("");
  const [context,setContext] = useState<"safari"|"embedded"|"other">("other");
  useEffect(() => {
    const element = dialog.current;
    if (!open) { element?.close(); return; }
    // Do not copy OAuth tokens, query strings, preview share links or private paths.
    const timer = window.setTimeout(() => {
      setLink(iosInstallAddress(window.location.origin,window.location.pathname));
      setContext(iosInstallContext(navigator.userAgent));
      setCopyState("idle");
    },0);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (element && !element.open) element.showModal();
    return () => { clearTimeout(timer); document.body.style.overflow = previous; element?.close(); };
  },[open]);

  const steps = [
    {Icon:Share,text:l.installAppIosStep1},
    {Icon:SquarePlus,text:l.installAppIosStep2},
    {Icon:Smartphone,text:l.installAppIosStep3},
  ];
  return <dialog ref={dialog} aria-labelledby={titleId} onCancel={event=>{event.preventDefault();onClose();}}
    className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-3xl border border-border bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/60">
    <header className="flex items-start justify-between gap-3">
      <h2 id={titleId} className="text-xl font-bold">{l.installAppIosTitle}</h2>
      <button type="button" onClick={onClose} aria-label={l.installAppClose} className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-300"><X aria-hidden size={20}/></button>
    </header>
    <p className="mt-3 text-sm text-slate-700">{l.installAppIosManual}</p>
    <section className="mt-4 rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-slate-900">
      <p className="font-bold">{context === "embedded" ? l.installAppIosEmbedded : context === "other" ? l.installAppIosOtherBrowser : l.installAppIosSafariHint}</p>
      <p className="mt-2">{l.installAppIosOpenSafari}</p>
      <label className="mt-3 block text-xs font-bold">{l.installAppIosAddress}
        <input ref={address} value={link} readOnly className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900" onFocus={e=>e.target.select()}/>
      </label>
      <button type="button" disabled={!link} className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-400 bg-white px-3 font-bold" onClick={async()=>{
        try { if(!navigator.clipboard?.writeText) throw new Error("CLIPBOARD_UNAVAILABLE");await navigator.clipboard.writeText(link);setCopyState("copied"); }
        catch {setCopyState("failed");address.current?.focus();address.current?.select();}
      }}><Copy size={16} aria-hidden/>{l.installAppIosCopy}</button>
      <p role="status" aria-live="polite" className="mt-2 text-xs">{copyState==="copied"?l.installAppIosCopied:copyState==="failed"?l.installAppIosCopyFallback:""}</p>
    </section>
    <ol className="mt-5 space-y-4">{steps.map(({Icon,text},index)=><li key={index} className="flex items-start gap-3 rounded-xl border border-slate-200 p-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white" aria-hidden>{index+1}</span>
      <div><Icon className="mb-2 h-6 w-6 text-sky-800" aria-hidden/><p className="text-sm leading-relaxed">{text}</p></div>
    </li>)}</ol>
    <p className="mt-4 text-sm text-slate-700">{l.installAppIosMissingAction}</p>
    <p className="mt-3 text-xs text-slate-600">{l.installAppIosPrivacy}</p>
    <button type="button" onClick={onClose} className="mt-5 min-h-11 w-full rounded-xl bg-slate-900 px-4 font-bold text-white">{l.installAppClose}</button>
  </dialog>;
}
