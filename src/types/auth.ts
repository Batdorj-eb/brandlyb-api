export type Role = "system_admin" | "store_admin";
export type Access = "full" | "readonly";

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  access: Access;
};
