import { describe, it, expect, beforeEach } from "bun:test";
import {
  createSession,
  validateSession,
  refreshSession,
  revokeSession,
  listUserSessions,
  __resetSessionsForTesting,
  hasRole,
  hasPermission,
  requirePermission,
  requireOwnership,
  canAccess,
  AuthError,
  getProfile,
  updateProfile,
  __resetProfilesForTesting,
  __resetAuditForTesting,
  listAudit,
  type AuthUser,
} from "@/integrations/auth";
import {
  signUploadUrl,
  signDownloadUrl,
  maskSignedUrl,
  registerUpload,
  copyObject,
  softDelete,
  listVersions,
  getStorageStats,
  __resetObjectsForTesting,
  __resetVersionsForTesting,
} from "@/integrations/storage";

const admin: AuthUser = { id: "u-admin", roles: ["administrator"], permissions: [] };
const student: AuthUser = { id: "u-1", roles: ["student"], permissions: [] };

describe("auth · sessions", () => {
  beforeEach(() => __resetSessionsForTesting());

  it("creates and validates a session", () => {
    const s = createSession({ userId: "u-1", deviceId: "d1" });
    expect(validateSession(s.id).userId).toBe("u-1");
  });

  it("expires sessions past ttl", () => {
    const s = createSession({ userId: "u-1", ttlMs: -1 });
    expect(() => validateSession(s.id)).toThrow(AuthError);
  });

  it("refresh extends expiry and lists per user", () => {
    const s = createSession({ userId: "u-1", ttlMs: 1000 });
    refreshSession(s.id, 60_000);
    expect(listUserSessions("u-1").length).toBe(1);
    revokeSession(s.id);
    expect(listUserSessions("u-1").length).toBe(0);
  });
});

describe("auth · permissions", () => {
  it("student inherits storage.write", () => {
    expect(hasPermission(student, "storage.write")).toBe(true);
    expect(hasRole(student, "student")).toBe(true);
    expect(hasRole(student, "administrator")).toBe(false);
  });

  it("admin passes higher gates", () => {
    expect(hasRole(admin, "moderator")).toBe(true);
    expect(hasPermission(admin, "admin.storage")).toBe(true);
    expect(canAccess(admin, { ownerId: "someone-else" })).toBe(true);
  });

  it("requirePermission throws on missing", () => {
    expect(() => requirePermission(student, "admin.storage")).toThrow(AuthError);
  });

  it("ownership check honors admin bypass", () => {
    expect(() => requireOwnership(student, "u-1")).not.toThrow();
    expect(() => requireOwnership(student, "u-2")).toThrow(AuthError);
    expect(() => requireOwnership(admin, "u-2")).not.toThrow();
  });
});

describe("auth · profiles", () => {
  beforeEach(() => __resetProfilesForTesting());
  it("returns default profile then merges patches", async () => {
    const p = await getProfile("u-1");
    expect(p.selectedExams).toEqual([]);
    const next = await updateProfile("u-1", { theme: "dark", selectedExams: ["ssc"] });
    expect(next.theme).toBe("dark");
    expect(next.selectedExams).toEqual(["ssc"]);
  });
});

describe("storage · signed urls", () => {
  it("signs upload/download with expiry", async () => {
    const up = await signUploadUrl({ bucket: "b", key: "k", expiresInSec: 60 });
    const dn = await signDownloadUrl({ bucket: "b", key: "k" });
    expect(up.method).toBe("PUT");
    expect(dn.method).toBe("GET");
    expect(maskSignedUrl(up.url)).not.toContain("/signed/");
  });
});

describe("storage · objects + versions", () => {
  beforeEach(() => {
    __resetObjectsForTesting();
    __resetVersionsForTesting();
    __resetAuditForTesting();
  });

  it("records upload, version, and audit event", () => {
    const o = registerUpload({ bucket: "b", key: "k", ownerId: "u-1", mimeType: "application/pdf", size: 1024, kind: "pdf" }, "u-1");
    expect(o.metadata.version).toBe(1);
    expect(listVersions(o.id).length).toBe(1);
    expect(listAudit({ action: "storage.upload" }).length).toBe(1);
  });

  it("does not duplicate versions on unchanged metadata", () => {
    registerUpload({ bucket: "b", key: "k", ownerId: "u-1", mimeType: "application/pdf", size: 1024, kind: "pdf", sha256: "x" });
    registerUpload({ bucket: "b", key: "k", ownerId: "u-1", mimeType: "application/pdf", size: 1024, kind: "pdf", sha256: "x" });
    const versions = listVersions("b::k");
    // second upload only bumps if metadata actually changed (updatedAt is ignored)
    expect(versions.length).toBe(1);
  });

  it("copy + soft delete + stats", () => {
    registerUpload({ bucket: "b", key: "k", ownerId: "u-1", mimeType: "image/png", size: 100, kind: "image" });
    copyObject({ bucket: "b", key: "k" }, { bucket: "b", key: "k2" });
    softDelete("b", "k");
    const stats = getStorageStats();
    expect(stats.counts.active).toBe(1);
    expect(stats.deletes).toBe(1);
  });
});
