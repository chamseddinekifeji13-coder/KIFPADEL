import {beforeEach,describe,expect,it,vi} from "vitest";
import {isPublicSponsor} from "@/domain/rules/public-sponsor-visibility";
import {listActiveSponsorsForPublic,listAllSponsorsForAdmin,listSponsorsForTournamentDisplay} from "@/modules/sponsors/repository";
import {createSupabaseServerClient} from "@/lib/supabase/server";
vi.mock("@/lib/supabase/server",()=>({createSupabaseServerClient:vi.fn()}));
const rows=[{id:"blocked",name:"Decathlon",is_active:true},{id:"other",name:"Local Partner",is_active:true}];
function query(data:unknown,error:unknown=null){return Object.assign(Promise.resolve({data,error}),{select:vi.fn().mockReturnThis(),eq:vi.fn().mockReturnThis(),order:vi.fn().mockReturnThis()});}
beforeEach(()=>vi.resetAllMocks());
describe("unapproved partner removal",()=>{
 it.each(["Decathlon"," DECATHLON ","Decathlon Tunisie","Ｄｅｃａｔｈｌｏｎ","Partenaire : Decathlon"])("hides %s",name=>expect(isPublicSponsor({name})).toBe(false));
 it.each(["Local Partner","Decathloniste","Other brand"])("preserves %s",name=>expect(isPublicSponsor({name})).toBe(true));
 it("filters public rows but keeps admin records",async()=>{
  vi.mocked(createSupabaseServerClient).mockResolvedValue({from:()=>query(rows)} as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
  expect((await listActiveSponsorsForPublic()).map(s=>s.id)).toEqual(["other"]);
  expect((await listAllSponsorsForAdmin()).map(s=>s.id)).toEqual(["blocked","other"]);
 });
 it("filters tournament linked partners",async()=>{
  vi.mocked(createSupabaseServerClient).mockResolvedValue({from:()=>query(rows.map(s=>({sponsors:s})))} as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
  expect((await listSponsorsForTournamentDisplay("t")).map(s=>s.id)).toEqual(["other"]);
 });
 it("does not reintroduce the brand in global fallback",async()=>{
  vi.mocked(createSupabaseServerClient).mockResolvedValue({from:(table:string)=>query(table==="sponsors"?rows:[{sponsors:rows[0]}])} as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
  expect((await listSponsorsForTournamentDisplay("t")).map(s=>s.id)).toEqual(["other"]);
 });
});
