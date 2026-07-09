/**
 * Security — authorization, RBAC, tenant isolation, input validation,
 * output sanitization, headers.
 */
export type Role = "admin" | "operator" | "editor" | "student" | (string & {});
export type Permission = string;

export type Principal = {
  user_id: string;
  tenant_id?: string;
  roles: Role[];
  permissions: Permission[];
};

export class AuthorizationError extends Error {
  constructor(message = "Forbidden") {
    super(message);
    this.name = "AuthorizationError";
  }
}

export function requireRole(principal: Principal | undefined, role: Role) {
  if (!principal) throw new AuthorizationError("Unauthenticated");
  if (!principal.roles.includes(role)) throw new AuthorizationError(`Missing role: ${role}`);
}

export function requirePermission(principal: Principal | undefined, permission: Permission) {
  if (!principal) throw new AuthorizationError("Unauthenticated");
  if (!principal.permissions.includes(permission)) {
    throw new AuthorizationError(`Missing permission: ${permission}`);
  }
}

export function requireTenant(principal: Principal | undefined, tenant_id: string) {
  if (!principal) throw new AuthorizationError("Unauthenticated");
  if (principal.tenant_id && principal.tenant_id !== tenant_id) {
    throw new AuthorizationError("Cross-tenant access denied");
  }
}

/** Escape HTML entities in untrusted string output. */
export function sanitizeText(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function defaultSecurityHeaders(): Record<string, string> {
  return {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "Permissions-Policy": "geolocation=(), microphone=(), camera=()",
  };
}

export type SignedRequest = { payload: string; signature: string; timestamp: string };

/** Deterministic request-signing hook. Implementations plug in HMAC/etc. */
export interface RequestSigner {
  sign(payload: string): Promise<SignedRequest> | SignedRequest;
  verify(req: SignedRequest): Promise<boolean> | boolean;
}
