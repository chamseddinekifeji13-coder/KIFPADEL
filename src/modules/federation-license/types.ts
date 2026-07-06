export type FederationLicenseStatus = "pending" | "verified" | "rejected";

export type FederationLicenseInfo = {
  number: string | null;
  category: string | null;
  status: FederationLicenseStatus | null;
  submittedAt: string | null;
  verifiedAt: string | null;
  rejectionReason: string | null;
};

export type FederationLicenseRpcRow = {
  ok?: boolean;
  error_code?: string;
  error_message?: string;
};

export function parseFederationLicenseRpcRow(
  data: unknown,
): FederationLicenseRpcRow | null {
  if (!data) return null;
  const row = (Array.isArray(data) ? data[0] : data) as FederationLicenseRpcRow;
  return row ?? null;
}
