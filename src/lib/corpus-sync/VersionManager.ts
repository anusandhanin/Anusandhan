import type { EntityType, Version } from "./types";

export type BumpLevel = "major" | "minor" | "patch";

export class VersionManager {
  private versions = new Map<string, Version[]>();

  latest(entityId: string): Version | undefined {
    const list = this.versions.get(entityId);
    return list?.[list.length - 1];
  }

  history(entityId: string): Version[] {
    return [...(this.versions.get(entityId) ?? [])];
  }

  async create(params: {
    entityId: string;
    entityType: EntityType;
    createdBy: string;
    changeSummary: string;
    payload: unknown;
    sourceVersion?: string;
    bump?: BumpLevel;
  }): Promise<Version> {
    const prev = this.latest(params.entityId);
    const bump = params.bump ?? "patch";
    const version: Version = {
      id: crypto.randomUUID(),
      entityId: params.entityId,
      entityType: params.entityType,
      major: (prev?.major ?? 0) + (bump === "major" ? 1 : 0),
      minor:
        bump === "major" ? 0 : (prev?.minor ?? 0) + (bump === "minor" ? 1 : 0),
      patch:
        bump === "patch" ? (prev?.patch ?? 0) + 1 : 0,
      createdAt: new Date().toISOString(),
      createdBy: params.createdBy,
      changeSummary: params.changeSummary,
      sourceVersion: params.sourceVersion,
      checksum: await checksum(params.payload),
      payload: params.payload,
    };
    const list = this.versions.get(params.entityId) ?? [];
    list.push(version);
    this.versions.set(params.entityId, list);
    return version;
  }

  getById(versionId: string): Version | undefined {
    for (const list of this.versions.values()) {
      const found = list.find((v) => v.id === versionId);
      if (found) return found;
    }
    return undefined;
  }
}

async function checksum(payload: unknown): Promise<string> {
  const data = new TextEncoder().encode(JSON.stringify(payload));
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
