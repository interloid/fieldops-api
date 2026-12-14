export class UserResponse {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  avatarUrl?: string | null;
  avatarKey?: string | null;
  jobTitle?: string | null;
  department?: string | null;
  location?: string | null;
  timezone?: string | null;
  bio?: string | null;
  preferences?: unknown;
  isActive: boolean;
  isOrgAdmin?: boolean;
  role?: string | null;
  organizationId?: string | null;
  organizationName?: string | null;
  organizationLogoUrl?: string | null;
  orgType?: string | null;
}
