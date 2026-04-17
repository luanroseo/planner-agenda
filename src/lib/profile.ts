export type OrgRole = "master" | "user";

export interface UserProfile {
  id: string;
  email: string | null;
  display_name: string;
  role: OrgRole;
}
