/**
 * Publication filter, not authorization: records remain in the database and staff tools.
 * Hide only explicit test markers; never a substring such as "Contest" or "Testour".
 * No population count or review score is inferred from these names.
 */
export function isTestClubName(name: string): boolean {
  const normalized = name.normalize("NFKC").trim();
  return /(?:^|[^\p{L}\p{N}])(?:club\s+(?:de\s+)?test|test\s+club)(?=$|[^\p{L}\p{N}])/iu.test(normalized) ||
    /[\[(]\s*test\s*[\])]/iu.test(normalized);
}

export function isPublicClub(club: { name: string; is_active?: boolean }): boolean {
  return club.is_active !== false && !isTestClubName(club.name);
}
