import { afterEach, describe, expect, it, vi } from "vitest";
import { iosInstallAddress, iosInstallContext, isIosDevice, isStandaloneDisplay, isBeforeInstallPromptEvent } from "@/lib/pwa/platform";
import { buildPwaInstallLabels } from "@/lib/pwa/labels";
import fr from "@/i18n/locales/fr/player.json";
import en from "@/i18n/locales/en/player.json";

afterEach(()=>vi.unstubAllGlobals());
describe("iOS install context (best effort)",()=>{
  it.each([
    ["Mozilla/5.0 (iPhone) Version/18.0 Mobile Safari/604.1","safari"],
    ["Mozilla/5.0 (iPad) Version/18.0 Safari/604.1","safari"],
    ["Mozilla/5.0 (iPhone) Safari/604.1 [FBAN/FBIOS;FBAV/123]","embedded"],
    ["Mozilla/5.0 (iPhone) Instagram 123 Mobile Safari/604.1","embedded"],
    ["Mozilla/5.0 (iPhone) WhatsApp/2.2 Safari/604.1","embedded"],
    ["Mozilla/5.0 (iPhone) CriOS/123 Mobile Safari/604.1","other"],
    ["Mozilla/5.0 (iPhone) FxiOS/123 Mobile Safari/604.1","other"],
    ["Mozilla/5.0 (iPhone) EdgiOS/123 Mobile Safari/604.1","other"],
    ["Mozilla/5.0 (iPhone) AppleWebKit/605.1 Mobile","other"],
  ])("classifies %s",(agent,expected)=>expect(iosInstallContext(agent)).toBe(expected));
  it("detects iPadOS desktop user agent without identifying normal Macs as iOS",()=>{
    vi.stubGlobal("navigator",{userAgent:"Mozilla/5.0 Macintosh Safari/605.1",platform:"MacIntel",maxTouchPoints:5});
    expect(isIosDevice()).toBe(true);
    vi.stubGlobal("navigator",{userAgent:"Mozilla/5.0 Macintosh Safari/605.1",platform:"MacIntel",maxTouchPoints:0});
    expect(isIosDevice()).toBe(false);
  });
  it.each(["iPhone","iPad","iPod"])("detects %s",device=>{
    vi.stubGlobal("navigator",{userAgent:`Mozilla/5.0 (${device})`,platform:device,maxTouchPoints:1});expect(isIosDevice()).toBe(true);
  });
  it("hides installation UI based on browser or legacy iOS standalone mode",()=>{
    vi.stubGlobal("window",{matchMedia:()=>({matches:true})});vi.stubGlobal("navigator",{standalone:false});expect(isStandaloneDisplay()).toBe(true);
    vi.stubGlobal("window",{matchMedia:()=>({matches:false})});vi.stubGlobal("navigator",{standalone:true});expect(isStandaloneDisplay()).toBe(true);
    vi.stubGlobal("navigator",{standalone:false});expect(isStandaloneDisplay()).toBe(false);
  });
});
describe("safe copy destination",()=>{
  it.each([
    ["/fr/messages?token=secret","https://preview.example.test/fr"],
    ["/en/auth/callback#access_token=secret","https://preview.example.test/en"],
    ["/en/profile?private=yes","https://preview.example.test/en"],
    ["/english","https://preview.example.test/fr"],
  ])("copies only locale home from %s",(path,expected)=>expect(iosInstallAddress("https://preview.example.test",path)).toBe(expected));
});
describe("install labels and Android compatibility",()=>{
  it.each([fr,en])("provides every guide label in both languages",dictionary=>{
    const l=buildPwaInstallLabels(dictionary);
    for(const [key,value] of Object.entries(l)) expect(typeof value==="string" && value.trim().length>0,key).toBe(true);
    expect(l.installAppIosCta).toMatch(/iPhone/);
    expect(l.installAppIosStep3).toMatch(/app web|Web App/);
    expect(l.installAppIosOpenSafari).toMatch(/Safari/);
  });
  it("preserves supported native installation prompts",()=>{
    expect(isBeforeInstallPromptEvent({prompt:()=>{},userChoice:Promise.resolve({outcome:"accepted"})} as unknown as Event)).toBe(true);
    expect(isBeforeInstallPromptEvent({prompt:null} as unknown as Event)).toBe(false);
  });
});
