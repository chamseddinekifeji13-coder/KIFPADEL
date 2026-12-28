import { describe, expect, it } from "vitest";
import { messagingError, parseMessagingWrite, validCursor } from "@/modules/messaging/validation";
const target = "00000000-0000-4000-8000-000000000001";
const key = "20000000-0000-4000-8000-000000000001";
describe("messaging request boundary", () => {
  it.each(["direct","reply"])("accepts %s using only allowlisted arguments", op => {
    const data = parseMessagingWrite({op,target,key,body:" Hello ",sender_id:"spoof",userId:"spoof"});
    expect(data).toEqual({p_op:op,p_target:target,p_key:key,p_body:"Hello",p_scope:null,p_cursor:null});
  });
  it.each<unknown>([null,[],{}, {op:"delete"},{op:"direct",target,key,body:" "},
    {op:"direct",target:"invalid",key,body:"Hi"}, {op:"direct",target,key:"bad",body:"Hi"},
    {op:"direct",target,key,body:"a".repeat(2001)}, {op:"announce",scope:"club",key,body:"Hello"},
    {op:"announce",scope:"other",key,body:"Hello"}, {op:"read",target},
    {op:"report",cursor:"-1",body:"reason"}, {op:"report",cursor:"1",body:"no"},
    {op:"block"}, {op:"reply",target,body:"No key"}])("rejects invalid payload %j", raw => {
    expect(parseMessagingWrite(raw)).toBeNull();
  });
  it.each(["all","admins","players"])("validates %s announcements", scope => {
    expect(parseMessagingWrite({op:"announce",scope,key,body:"Announcement"})).toMatchObject({p_op:"announce",p_scope:scope,p_target:null});
  });
  it("preserves int64 cursor precision as strings", () => {
    expect(validCursor("9223372036854775807")).toBe(true);
    expect(validCursor("9223372036854775808")).toBe(false);
    expect(validCursor("9007199254740993")).toBe(true);
    for (const v of ["-1","1.5","1e3",1,null,undefined,"x","1".repeat(20)]) expect(validCursor(v)).toBe(false);
    expect(parseMessagingWrite({op:"read",target,cursor:"9007199254740993"})).toMatchObject({p_cursor:"9007199254740993"});
  });
  it("does not leak raw database errors", () => {
    expect(messagingError("relation private_messages not found")).toBe("MSG_UNAVAILABLE");
    expect(messagingError("MSG_FORBIDDEN")).toBe("MSG_FORBIDDEN");
    expect(messagingError("MSG_RATE")).toBe("MSG_RATE");
  });
});
