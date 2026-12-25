export interface JwtPermission {
  id: string;
  name: string;
}

export interface JwtRole {
  id: string;
  name: string;
  isAdmin?: boolean;
  permissions?: JwtPermission[];
}

export interface JwtPayload {
  sub?: string;
  id?: string;
  email?: string;
  name?: string;
  username?: string;
  status?: boolean;
  role?: string;
  roles?: JwtRole[];
  permissions?: JwtPermission[];
  type?: 'access' | 'refresh';
  jti?: string;
  familyId?: string;
  iat?: number;
  exp?: number;
}

export interface AuthenticatedUser {
  userId: string;
  id: string;
  email?: string;
  username?: string;
  status?: boolean;
  role: string | null;
  roles: JwtRole[];
  isAdmin: boolean;
  permissions: JwtPermission[];
  familyId?: string;
}
