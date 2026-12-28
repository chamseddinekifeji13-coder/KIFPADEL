"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Inbox, Person, PrivateMessage, BlockedPerson, MessageReport } from "@/modules/messaging/types";
import { messagingGet, messagingWrite } from "@/modules/messaging/client";

const field = "min-h-11 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground";
const button = "min-h-11 rounded-xl border border-border px-4 py-2 text-sm font-bold disabled:opacity-50";

export function MessagingPanel({ locale, userId, labels: l }: { locale: string; userId: string; labels: Record<string,string> }) {
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [listBefore, setListBefore] = useState("");
  const [selected, setSelected] = useState("");
  const [before, setBefore] = useState("");
  const [messages, setMessages] = useState<PrivateMessage[]>([]);
  const [loadedThread, setLoadedThread] = useState("");
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState<Person[]>([]);
  const [person, setPerson] = useState<Person | null>(null);
  const [audience, setAudience] = useState("direct");
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [blocks, setBlocks] = useState<BlockedPerson[]>([]);
  const [reports, setReports] = useState<MessageReport[]>([]);
  const [reportMessage, setReportMessage] = useState("");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const thread = inbox?.threads.find(t => t.id === selected);
  const showError = useCallback((e: unknown) => setError(l[e instanceof Error ? e.message : "MSG_UNAVAILABLE"] ?? l.MSG_UNAVAILABLE), [l]);
  const refresh = useCallback(async () => {
    const data = await messagingGet<Inbox>({ op: "inbox", ...(listBefore ? { before: listBefore } : {}) });
    setInbox(data);
  }, [listBefore]);

  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    const load = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const data = await messagingGet<Inbox>({ op: "inbox", ...(listBefore ? { before: listBefore } : {}) }, controller.signal);
        if (alive) setInbox(data);
      } catch (e) { if (alive) showError(e); }
    };
    void load();
    const timer = window.setInterval(load, 15000);
    window.addEventListener("focus", load);
    return () => { alive = false; controller.abort(); clearInterval(timer); window.removeEventListener("focus", load); };
  }, [listBefore, showError]);

  useEffect(() => {
    if (!selected) return;
    let alive = true;
    const controller = new AbortController();
    const load = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const data = await messagingGet<PrivateMessage[]>({ op: "messages", id: selected, ...(before ? { before } : {}) }, controller.signal);
        if (alive) { setMessages(data); setLoadedThread(selected); }
      } catch (e) { if (alive) showError(e); }
    };
    void load();
    const timer = window.setInterval(load,15000);
    window.addEventListener("focus", load);
    return () => { alive = false; controller.abort(); clearInterval(timer); window.removeEventListener("focus", load); };
  }, [selected,before,showError]);

  async function runAction(input: Record<string,unknown>, success = l.saved) {
    setPending(true); setError(""); setStatus("");
    try {
      await messagingWrite(input);
      setStatus(success);
      await refresh();
      return true;
    } catch(e) { showError(e); return false; }
    finally { setPending(false); }
  }
  function openThread(id: string) {
    setBody(""); setConfirmed(false); setSelected(id); setBefore(""); setPerson(null); setAudience("direct"); setMessages([]); setLoadedThread(""); setReportMessage(""); setStatus(""); setError("");
  }
  async function send(event: React.FormEvent) {
    event.preventDefault();
    const collective = audience !== "direct";
    if (collective && !confirmed) return;
    const input = collective
      ? { op: "announce", target: audience.startsWith("club:") ? audience.slice(5) : null, scope: audience.startsWith("club:") ? "club" : audience, body }
      : person ? { op: "direct", target: person.id, body } : { op: "reply", target: selected, body };
    const fingerprint = JSON.stringify(input);
    if (attempt.current?.fingerprint !== fingerprint) attempt.current = { fingerprint, key: crypto.randomUUID() };
    setPending(true); setError(""); setStatus("");
    try {
      const result = await messagingWrite<{ threadId: string; recipients?: number; reused: boolean }>({ ...input, key: attempt.current.key });
      attempt.current = null; setBody(""); setConfirmed(false); setPerson(null); setAudience("direct");
      setSelected(result.threadId); setBefore(""); setLoadedThread("");
      setStatus(result.recipients === undefined ? l.sent : `${l.sent} · ${result.recipients} ${l.recipients}`);
      // Read after write failure must not retry an already accepted send.
      try {
        setListBefore("");
        setInbox(await messagingGet<Inbox>({ op: "inbox" }));
        const data = await messagingGet<PrivateMessage[]>({ op: "messages", id: result.threadId });
        setMessages(data); setLoadedThread(result.threadId);
      } catch { setError(l.refreshFailed); }
    } catch(e) { showError(e); }
    finally { setPending(false); }
  }
  const loaded = selected && loadedThread === selected;
  const collective = audience !== "direct";

  return <section className="space-y-5 pb-8">
    <header><h1 className="text-2xl font-bold">{l.title}</h1><p className="mt-2 text-sm text-foreground-muted">{l.notice}</p></header>
    <p role="alert" className="text-sm text-red-600">{error}</p>
    <p role="status" aria-live="polite" className="text-sm text-emerald-700">{status}</p>
    {!inbox && !error ? <p>{l.loading}</p> : null}
    <div className="grid gap-5 md:grid-cols-[minmax(220px,1fr)_2fr]">
      <aside className="space-y-3 rounded-2xl border border-border p-4">
        <h2 className="font-bold">{l.inbox} · {inbox?.unread ?? 0} {l.unread}</h2>
        <button className={button} onClick={() => { setSelected(""); setPerson(null); setBody(""); setStatus(""); setAudience("direct"); }} disabled={pending}>{l.newMessage}</button>
        {inbox?.threads.length === 0 ? <p className="text-sm">{l.empty}</p> : null}
        <ul className="space-y-2">{inbox?.threads.map(t => <li key={t.id}>
          <button className={`${field} text-left ${selected === t.id ? "border-gold" : ""}`} onClick={() => openThread(t.id)} disabled={pending}>
            <span className="block break-words font-bold">{t.title} {t.unread > 0 ? `(${t.unread})` : ""}</span>
            <span className="text-xs">{t.kind === "announcement" ? `${l.announcement} · ${t.club_name || l[t.scope ?? "all"]}` : l.private}</span>
          </button>
        </li>)}</ul>
        {inbox?.threads.length === 50 ? <button className={button} onClick={() => { setListBefore(inbox.threads.at(-1)!.latest_id); setSelected(""); }} disabled={pending}>{l.olderThreads}</button> : null}
        {listBefore ? <button className={button} onClick={() => { setListBefore(""); setSelected(""); }}>{l.latest}</button> : null}
      </aside>
      <div className="min-w-0 space-y-4 rounded-2xl border border-border p-4">
        {!selected ? <div className="space-y-3">
          <label className="block text-sm">{l.audience}
            <select className={field} value={audience} onChange={e => { setAudience(e.target.value); setConfirmed(false); setPerson(null); }} disabled={pending}>
              <option value="direct">{l.private}</option>
              {inbox?.superAdmin ? <><option value="all">{l.all}</option><option value="admins">{l.admins}</option><option value="players">{l.players}</option></> : null}
              {inbox?.clubs.map(c => <option key={c.id} value={`club:${c.id}`}>{l.clubPlayers} — {c.name}</option>)}
            </select>
          </label>
          {!collective ? <form className="space-y-2" onSubmit={async e => {
            e.preventDefault(); setError(""); setPending(true);
            try { setPeople(await messagingGet<Person[]>({ op: "people", q: query })); } catch(e) { showError(e); } finally { setPending(false); }
          }}>
            <label className="block text-sm">{l.findPerson}<input className={field} minLength={2} maxLength={80} value={query} onChange={e => setQuery(e.target.value)} required /></label>
            <button className={button} disabled={pending}>{l.search}</button>
            <ul className="max-h-60 space-y-2 overflow-auto">{people.map(p => <li key={p.id}><button type="button" className={`${field} text-left ${person?.id===p.id?"border-gold":""}`} onClick={() => setPerson(p)}>{p.display_name} · {l[p.role]}</button></li>)}</ul>
            {person ? <p className="text-sm">{l.to} {person.display_name}</p> : <p className="text-xs">{l.selectPerson}</p>}
          </form> : <p className="text-sm">{l.broadcastHint}</p>}
        </div> : <>
          <h2 className="font-bold">{thread?.title ?? l.conversation}</h2>
          {thread?.peer_id ? <button className={button} disabled={pending} onClick={() => void runAction({ op: thread.blocked_by_me ? "unblock" : "block", target: thread.peer_id })}>{thread.blocked_by_me ? l.unblock : l.block}</button> : null}
          {thread?.blocked ? <p className="text-sm">{l.blockedHint}</p> : null}
          <div className="max-h-[55vh] space-y-3 overflow-auto" aria-label={l.conversation}>
            {loaded ? messages.map(m => <article key={m.id} className={`rounded-xl border border-border p-3 ${m.sender_id===userId?"bg-gold/10":"bg-surface"}`}>
              <p className="text-xs font-bold">{m.sender_name} · {new Date(m.created_at).toLocaleString(locale)}</p>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm">{m.body}</p>
              {m.sender_id!==userId ? <button className="mt-2 min-h-8 text-xs underline" onClick={() => { setReportMessage(m.id); setReason(""); }}>{l.report}</button> : null}
            </article>) : <p>{l.loading}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {loaded && messages.length===50 ? <button className={button} onClick={() => { setLoadedThread(""); setBefore(messages[0].id); }}>{l.olderMessages}</button> : null}
            {before ? <button className={button} onClick={() => { setLoadedThread(""); setBefore(""); }}>{l.latest}</button> : null}
            {loaded && messages.length>0 && !before ? <button className={button} disabled={pending} onClick={() => void runAction({ op:"read",target:selected,cursor:messages.at(-1)!.id },l.readSaved)}>{l.markRead}</button> : null}
          </div>
          {thread?.kind === "announcement" ? <p className="text-sm">{l.readOnly}</p> : null}
        </>}
        {(!selected || (thread?.kind==="direct" && !thread.blocked)) ? <form className="space-y-3" onSubmit={send}>
          <label className="block text-sm">{l.message}<textarea className={field} rows={5} value={body} onChange={e => setBody(e.target.value)} minLength={1} maxLength={2000} required disabled={pending} /></label>
          {collective ? <label className="flex gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} required />{l.confirmBroadcast}</label> : null}
          <button className={`${button} bg-gold text-black`} disabled={pending || (!collective && !selected && !person) || (collective && !confirmed)}>{pending?l.sending:l.send}</button>
          <p className="text-xs text-foreground-muted">{l.limitHint}</p>
        </form> : null}
        {reportMessage ? <form className="space-y-2 border-t border-border pt-4" onSubmit={async e=>{
          e.preventDefault(); if (await runAction({op:"report",cursor:reportMessage,body:reason},l.reportSaved)) setReportMessage("");
        }}><label className="block text-sm">{l.reportReason}<textarea className={field} value={reason} onChange={e=>setReason(e.target.value)} minLength={3} maxLength={500} required /></label>
          <p className="text-xs">{l.reportHint}</p><button className={button} disabled={pending}>{l.report}</button> <button type="button" className={button} onClick={()=>setReportMessage("")}>{l.cancel}</button>
        </form> : null}
      </div>
    </div>
    <details className="rounded-xl border border-border p-4"><summary>{l.blockedPeople}</summary>
      <button className={button} onClick={async()=>{try{setBlocks(await messagingGet<BlockedPerson[]>({op:"blocks"}));}catch(e){showError(e);}}}>{l.refresh}</button>
      {blocks.map(p=><div key={p.id} className="flex items-center justify-between gap-2 py-2"><span>{p.display_name}</span><button className={button} disabled={pending} onClick={async()=>{if(await runAction({op:"unblock",target:p.id}))setBlocks(b=>b.filter(x=>x.id!==p.id));}}>{l.unblock}</button></div>)}
    </details>
    {inbox?.superAdmin ? <details className="space-y-3 rounded-xl border border-border p-4"><summary>{l.reports}</summary>
      <button className={button} onClick={async()=>{try{setReports(await messagingGet<MessageReport[]>({op:"reports"}));}catch(e){showError(e);}}}>{l.refresh}</button>
      <p className="text-xs">{l.reportsHint}</p>
      {reports.map(r=><article key={r.id} className="space-y-2 border-t border-border py-3"><p>{r.sender_name}</p><blockquote className="whitespace-pre-wrap break-words">{r.body_snapshot}</blockquote><p className="whitespace-pre-wrap break-words">{r.reason}</p><button className={button} disabled={pending} onClick={async()=>{if(await runAction({op:"resolve",target:r.id}))setReports(items=>items.filter(x=>x.id!==r.id));}}>{l.resolve}</button></article>)}
    </details> : null}
  </section>;
}
