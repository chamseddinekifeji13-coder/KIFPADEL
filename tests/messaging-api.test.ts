import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/messaging/route";
import { createSupabaseRouteApiClient } from "@/lib/supabase/route-api";
vi.mock("@/lib/supabase/route-api",()=>({createSupabaseRouteApiClient:vi.fn()}));
const getUser=vi.fn();const rpc=vi.fn();const attachCookies=vi.fn((response:Response)=>response);
const url="https://preview.example.test/api/messaging";
const target="00000000-0000-4000-8000-000000000001";
const key="20000000-0000-4000-8000-000000000001";
function post(body:unknown,origin="https://preview.example.test") {
 return new Request(url,{method:"POST",headers:{origin,"Content-Type":"application/json"},body:JSON.stringify(body)});
}
beforeEach(()=>{
 vi.clearAllMocks();getUser.mockResolvedValue({data:{user:{id:"viewer"}},error:null});rpc.mockResolvedValue({data:{ok:true},error:null});
 vi.mocked(createSupabaseRouteApiClient).mockResolvedValue({supabase:{auth:{getUser},rpc},attachCookies} as unknown as Awaited<ReturnType<typeof createSupabaseRouteApiClient>>);
});
describe("messaging API",()=>{
 it("requires a session for reads",async()=>{
  getUser.mockResolvedValue({data:{user:null},error:null});
  const result=await GET(new Request(url));expect(result.status).toBe(401);expect(rpc).not.toHaveBeenCalled();
 });
 it("requires a session for writes",async()=>{
  getUser.mockResolvedValue({data:{user:null},error:null});
  expect((await POST(post({op:"direct",target,key,body:"Hi"}))).status).toBe(401);expect(rpc).not.toHaveBeenCalled();
 });
 it("rejects cross-origin writes before session access",async()=>{
  expect((await POST(post({op:"block",target},"https://other.example.test"))).status).toBe(403);
  expect(createSupabaseRouteApiClient).not.toHaveBeenCalled();
 });
 it("never forwards a forged sender to SQL",async()=>{
  const result=await POST(post({op:"direct",target,key,body:"Hello",sender_id:"attacker"}));
  expect(result.status).toBe(200);expect(rpc).toHaveBeenCalledExactlyOnceWith("messaging_write",{
   p_op:"direct",p_target:target,p_key:key,p_body:"Hello",p_scope:null,p_cursor:null,
  });
 });
 it.each(["op=unknown", "op=messages", "op=messages&id=bad", "op=inbox&before=-1", "op=messages&id="+target+"&before=9223372036854775808"])("rejects invalid GET %s",async query=>{
  expect((await GET(new Request(url+"?"+query))).status).toBe(400);expect(rpc).not.toHaveBeenCalled();
 });
 it("returns no-store responses and session cookies",async()=>{
  const result=await GET(new Request(url+"?op=messages&id="+target+"&before=9007199254740993"));
  expect(result.headers.get("Cache-Control")).toContain("no-store");expect(result.headers.get("Vary")).toBe("Cookie");expect(attachCookies).toHaveBeenCalled();
  expect(rpc).toHaveBeenCalledWith("messaging_read",expect.objectContaining({p_op:"messages",p_id:target,p_before:"9007199254740993"}));
 });
 it.each([["MSG_FORBIDDEN",403],["MSG_BLOCKED",422],["MSG_RATE",429],["MSG_AUTH",401],["sensitive table detail",503]] as const)("maps %s without returning database details",async(message,status)=>{
  rpc.mockResolvedValue({data:null,error:{message}});const result=await GET(new Request(url));
  expect(result.status).toBe(status);const json=await result.json();expect(json.error).toMatch(/^MSG_/);expect(json).not.toHaveProperty("details");
 });
 it("rejects malformed JSON",async()=>{
  const req=new Request(url,{method:"POST",headers:{origin:"https://preview.example.test"},body:"{"});
  expect((await POST(req)).status).toBe(400);expect(rpc).not.toHaveBeenCalled();
 });
 it("rejects oversized bodies",async()=>{
  expect((await POST(post({op:"direct",target,key,body:"a".repeat(17000)}))).status).toBe(413);expect(rpc).not.toHaveBeenCalled();
 });
 it("does not reveal network exceptions",async()=>{
  rpc.mockRejectedValue(new Error("private request data"));const result=await GET(new Request(url));
  expect(result.status).toBe(503);expect(await result.json()).toEqual({error:"MSG_UNAVAILABLE"});
 });
});
