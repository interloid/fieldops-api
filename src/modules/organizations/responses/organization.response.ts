export class OrganizationResponse {
  id: string;
  name: string;
  industry?: string | null;
  type?: string;
  region?: string | null;
  categories?: string[];
  logoUrl?: string | null;
  profile?: unknown;
  verificationStatus?: string;
  verifiedAt?: Date | null;
  verificationNote?: string | null;
  createdAt: Date;
  updatedAt: Date;
}
