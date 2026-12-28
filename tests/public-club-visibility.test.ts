import { beforeEach, describe, expect, it, vi } from "vitest";
import { isPublicClub, isTestClubName } from "@/domain/rules/public-club-visibility";
import { fetchClubs, fetchClubById, fetchPublicClubById } from "@/modules/clubs/repository";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

vi.mock("@/lib/supabase/server",()=>({createSupabaseServerClient:vi.fn()}));
vi.mock("@/lib/supabase/admin",()=>({createSupabaseAdminClient:vi.fn()}));
const real = { id:"real",name:"Club Testour",city:"Testour",is_active:true };
const test = { id:"test",name:"PADELINAS (club Test)",city:"Sousse",is_active:true };
function query(data: unknown, error: unknown = null) {
  return {
    select:vi.fn().mockReturnThis(),eq:vi.fn().mockReturnThis(),ilike:vi.fn().mockReturnThis(),
    order:vi.fn().mockResolvedValue({data,error}),maybeSingle:vi.fn().mockResolvedValue({data,error}),
  };
}
beforeEach(()=>vi.resetAllMocks());
describe("explicit test-club publication markers",()=>{
  it.each(["PADELINAS (club Test)","CLUB DE TEST — Sousse","Test Club","Padel [TEST]","Padel ( test )","Club\u00a0Test"])("hides %s",name=>{
    expect(isTestClubName(name)).toBe(true);
    expect(isPublicClub({name,is_active:true})).toBe(false);
  });
  it.each(["Club Testour","Contest Padel","Les Testeurs","Testament","Tennis Club","PADELINAS","Testour Padel"])("preserves non-test club %s",name=>expect(isTestClubName(name)).toBe(false));
  it("also excludes inactive clubs",()=>expect(isPublicClub({name:"Real Club",is_active:false})).toBe(false));
});
describe("club discovery boundaries",()=>{
  it("filters test clubs on the normal read path, keeping city filtering",async()=>{
    const q=query([real,test]);
    vi.mocked(createSupabaseServerClient).mockResolvedValue({from:()=>q} as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
    expect((await fetchClubs(" Testour ")).map(c=>c.id)).toEqual(["real"]);
    expect(q.ilike).toHaveBeenCalledWith("city","%Testour%");
    expect(q.eq).toHaveBeenCalledWith("is_active",true);
    expect(createSupabaseAdminClient).not.toHaveBeenCalled();
  });
  it("applies exactly the same filter on the elevated fallback",async()=>{
    const q=query(null,{message:"RLS error"});const admin=query([test,real]);
    vi.mocked(createSupabaseServerClient).mockResolvedValue({from:()=>q} as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
    vi.mocked(createSupabaseAdminClient).mockReturnValue({from:()=>admin} as unknown as ReturnType<typeof createSupabaseAdminClient>);
    const warning=vi.spyOn(console,"warn").mockImplementation(()=>{});
    expect((await fetchClubs()).map(c=>c.id)).toEqual(["real"]);
    warning.mockRestore();
  });
  it("keeps internal detail available for staff/settings/history but hides the player detail",async()=>{
    const q=query(test);
    vi.mocked(createSupabaseServerClient).mockResolvedValue({from:()=>q} as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
    expect((await fetchClubById("test"))?.id).toBe("test");
    expect(await fetchPublicClubById("test")).toBeNull();
  });
  it("does not leak fallback test-club details through direct player links",async()=>{
    const q=query(null);const admin=query(test);
    vi.mocked(createSupabaseServerClient).mockResolvedValue({from:()=>q} as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
    vi.mocked(createSupabaseAdminClient).mockReturnValue({from:()=>admin} as unknown as ReturnType<typeof createSupabaseAdminClient>);
    expect(await fetchPublicClubById("test")).toBeNull();
  });
  it("preserves a real club detail",async()=>{
    const q=query(real);
    vi.mocked(createSupabaseServerClient).mockResolvedValue({from:()=>q} as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
    expect((await fetchPublicClubById("real"))?.id).toBe("real");
  });
});

describe("indirect public discovery",()=>{
  it("hides test club tournaments from discovery", async()=>{
    const { listDiscoverableTournaments } = await import("@/modules/tournaments/repository");
    const rows=[
      {id:"real-t",club_id:"real",title:"Real tournament",clubs:{name:"Club Testour",city:"Testour"}},
      {id:"test-t",club_id:"test",title:"Test tournament",clubs:[{name:"PADELINAS (club Test)",city:"Sousse"}]},
    ];
    const q={select:vi.fn().mockReturnThis(),in:vi.fn().mockReturnThis(),eq:vi.fn().mockReturnThis(),
      order:vi.fn().mockResolvedValue({data:rows,error:null})};
    vi.mocked(createSupabaseServerClient).mockResolvedValue({from:()=>q} as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
    expect((await listDiscoverableTournaments()).map(t=>t.id)).toEqual(["real-t"]);
  });
  it("hides test club matches from public discovery but retains own-match history", async()=>{
    const { fetchOpenMatches, fetchUserOpenMatches } = await import("@/modules/matches/repository");
    const rows=[{id:"real-m",club_id:"real",starts_at:new Date(Date.now()+3600000).toISOString(),status:"open"},
      {id:"test-m",club_id:"test",starts_at:new Date(Date.now()+3600000).toISOString(),status:"open"}];
    const matchQuery=()=>Object.assign(Promise.resolve({data:rows,error:null}),{select:vi.fn().mockReturnThis(),eq:vi.fn().mockReturnThis(),in:vi.fn().mockReturnThis(),gte:vi.fn().mockReturnThis(),
      order:vi.fn().mockResolvedValue({data:rows,error:null})});
    const clubQuery={select:vi.fn().mockReturnThis(),in:vi.fn().mockResolvedValue({data:[real,test],error:null})};
    const participantsQuery=Object.assign(Promise.resolve({data:[],error:null}),{select:vi.fn().mockReturnThis(),in:vi.fn().mockResolvedValue({data:[],error:null}),
      eq:vi.fn().mockReturnThis(),not:vi.fn().mockResolvedValue({data:[],error:null})});
    vi.mocked(createSupabaseServerClient).mockResolvedValue({from:(table:string)=>table==="clubs"?clubQuery:table==="match_participants"?participantsQuery:matchQuery()} as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
    expect((await fetchOpenMatches()).map(m=>m.id)).toEqual(["real-m"]);
    expect((await fetchUserOpenMatches("self")).map(m=>m.id)).toContain("test-m");
  });
});
