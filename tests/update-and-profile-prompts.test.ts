import { afterEach, describe, expect, it, vi } from "vitest";
import { activateUpdateAndReload, isNewAppVersion, isSensitiveUpdatePath, observeWorkerUpdate } from "@/lib/pwa/update-policy";
import { isReminderSnoozed, missingProfileSuggestions, PROFILE_REMINDER_DELAY_MS, reminderStorageKey } from "@/domain/rules/profile-reminder";
import { getProfileReminder } from "@/modules/players/profile-reminder";
import type { SupabaseClient } from "@supabase/supabase-js";

afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers();});
describe("update policy",()=>{
  it.each(["/fr/book","/en/book/court","/fr/bookings/invite/1","/fr/messages","/en/matches/new","/fr/profile/edit","/en/profile/wallet","/fr/auth/sign-in"])("protects action screen %s",path=>expect(isSensitiveUpdatePath(path)).toBe(true));
  it.each(["/fr","/en/clubs","/fr/profile","/fr/play-now"])("does not mark read-only screen %s sensitive",path=>expect(isSensitiveUpdatePath(path)).toBe(false));
  it("only treats valid, different build ids as an update",()=>{
    expect(isNewAppVersion("old",{version:"new"})).toBe(true);
    for(const result of [null,{},"new",{version:123},{version:""},{version:"old"}]) expect(isNewAppVersion("old",result)).toBe(false);
    expect(isNewAppVersion(undefined,{version:"new"})).toBe(false);
  });
  it("sees a worker already waiting without activating it",()=>{
    vi.stubGlobal("navigator",{serviceWorker:{controller:{}}});
    const waiting={postMessage:vi.fn()};const reg=Object.assign(new EventTarget(),{waiting,installing:null});
    const notify=vi.fn();const stop=observeWorkerUpdate(reg as unknown as ServiceWorkerRegistration,notify);
    expect(notify).toHaveBeenCalledTimes(1);expect(waiting.postMessage).not.toHaveBeenCalled();stop();
  });
  it("tracks a worker already installing, and removes all listeners",()=>{
    vi.stubGlobal("navigator",{serviceWorker:{controller:{}}});
    const worker=Object.assign(new EventTarget(),{state:"installing"});
    const reg=Object.assign(new EventTarget(),{waiting:null,installing:worker});
    const notify=vi.fn();const stop=observeWorkerUpdate(reg as unknown as ServiceWorkerRegistration,notify);
    worker.state="installed";worker.dispatchEvent(new Event("statechange"));expect(notify).toHaveBeenCalledOnce();
    stop();worker.dispatchEvent(new Event("statechange"));expect(notify).toHaveBeenCalledOnce();
  });
  it("does not announce the first install as a waiting upgrade",()=>{
    vi.stubGlobal("navigator",{serviceWorker:{controller:null}});
    const worker=Object.assign(new EventTarget(),{state:"installed"});
    const reg=Object.assign(new EventTarget(),{waiting:null,installing:worker});const notify=vi.fn();
    observeWorkerUpdate(reg as unknown as ServiceWorkerRegistration,notify)();expect(notify).not.toHaveBeenCalled();
  });
  it("reloads only the explicit action's tab after activation",async()=>{
    const serviceWorker=new EventTarget();vi.stubGlobal("navigator",{serviceWorker});
    const reload=vi.fn();const worker={postMessage:vi.fn()};
    // Observing a controller change outside a refresh request does nothing.
    serviceWorker.dispatchEvent(new Event("controllerchange"));expect(reload).not.toHaveBeenCalled();
    const promise=activateUpdateAndReload({waiting:worker} as unknown as ServiceWorkerRegistration,reload);
    expect(worker.postMessage).toHaveBeenCalledWith({type:"SKIP_WAITING"});expect(reload).not.toHaveBeenCalled();
    serviceWorker.dispatchEvent(new Event("controllerchange"));await promise;expect(reload).toHaveBeenCalledOnce();
    serviceWorker.dispatchEvent(new Event("controllerchange"));expect(reload).toHaveBeenCalledOnce();
  });
  it("does not force a reload if activation times out",async()=>{
    vi.useFakeTimers();const serviceWorker=new EventTarget();vi.stubGlobal("navigator",{serviceWorker});const reload=vi.fn();
    const promise=activateUpdateAndReload({waiting:{postMessage:vi.fn()}} as unknown as ServiceWorkerRegistration,reload);
    const rejection=expect(promise).rejects.toThrow("UPDATE_TIMEOUT");
    await vi.advanceTimersByTimeAsync(10000);await rejection;
    serviceWorker.dispatchEvent(new Event("controllerchange"));expect(reload).not.toHaveBeenCalled();
  });
  it("uses an explicit normal refresh when no waiting worker exists (including iOS browser)",async()=>{
    const reload=vi.fn();await activateUpdateAndReload(undefined,reload);expect(reload).toHaveBeenCalledOnce();
  });
});

describe("optional profile suggestions",()=>{
  it("does not require birth date or age sharing to use the app",()=>{
    expect(missingProfileSuggestions({city:"Sousse",governorate:"Sousse"},null)).toEqual(["birthDate"]);
    expect(missingProfileSuggestions({city:"Sousse",governorate:"Sousse"},"1990-01-01")).toEqual([]);
    expect(missingProfileSuggestions({city:" ",governorate:null},null)).toEqual(["locality","birthDate"]);
  });
  it("isolates dismissals by user and expires them in seven days",()=>{
    const now=100000;
    expect(reminderStorageKey("a")).not.toBe(reminderStorageKey("b"));
    expect(isReminderSnoozed(String(now+PROFILE_REMINDER_DELAY_MS),now)).toBe(true);
    expect(isReminderSnoozed(String(now),now)).toBe(false);
    expect(isReminderSnoozed("NaN",now)).toBe(false);
    expect(isReminderSnoozed(null,now)).toBe(false);
    expect(isReminderSnoozed(String(now+PROFILE_REMINDER_DELAY_MS+1),now)).toBe(false);
  });
  function client(user: unknown,profile:unknown,privateRow:unknown,failed=false){
    const eq=vi.fn().mockReturnThis();const from=vi.fn((table:string)=>({select:vi.fn().mockReturnThis(),eq,maybeSingle:vi.fn().mockResolvedValue({data:table==="profiles"?profile:privateRow,error:failed?{message:"offline"}:null})}));
    return {client:{auth:{getUser:vi.fn().mockResolvedValue({data:{user},error:null})},from} as unknown as SupabaseClient,eq,from};
  }
  it("returns only own missing-field flags, never birth dates",async()=>{
    const c=client({id:"self"},{city:"Sousse",governorate:null,suspended_at:null},{birth_date:"1990-01-01"});
    const result=await getProfileReminder(c.client);
    expect(result).toEqual({userId:"self",fields:["locality"]});expect(JSON.stringify(result)).not.toContain("1990");
    expect(c.eq).toHaveBeenCalledWith("id","self");expect(c.eq).toHaveBeenCalledWith("player_id","self");
  });
  it("does not query personal data for visitors",async()=>{
    const c=client(null,null,null);expect(await getProfileReminder(c.client)).toBeNull();expect(c.from).not.toHaveBeenCalled();
  });
  it("hides the reminder if data is unavailable or user suspended",async()=>{
    expect(await getProfileReminder(client({id:"self"},{city:null},null,true).client)).toBeNull();
    expect(await getProfileReminder(client({id:"self"},{suspended_at:"today"},null).client)).toBeNull();
    expect(await getProfileReminder(client({id:"self"},null,null).client)).toBeNull();
  });
});

describe("public build version route",()=>{
  it("returns only the public build id with no-store headers",async()=>{
    vi.stubEnv("NEXT_PUBLIC_APP_BUILD_ID","build-public-test");
    try {
      const {GET}=await import("@/app/api/app-version/route");
      const response=GET();
      expect(await response.json()).toEqual({version:"build-public-test"});
      expect(response.headers.get("Cache-Control")).toContain("no-store");
    } finally {vi.unstubAllEnvs();}
  });
});
