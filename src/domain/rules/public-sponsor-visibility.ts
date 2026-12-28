/** The operator confirmed that Decathlon is not an authorized partner. */
export function isPublicSponsor(sponsor: { name: string }): boolean {
  return !/(?:^|[^\p{L}\p{N}])decathlon(?=$|[^\p{L}\p{N}])/iu.test(sponsor.name.normalize("NFKC"));
}
