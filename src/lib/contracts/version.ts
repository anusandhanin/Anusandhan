import { InvalidVersionError } from "./errors";
import type { ChangeLevel, ParsedVersion, SemVer } from "./types";

const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)$/;

export function parseVersion(version: string): ParsedVersion {
  const match = SEMVER_RE.exec(version);
  if (!match) throw new InvalidVersionError(version);
  const [, major, minor, patch] = match;
  return {
    major: Number(major),
    minor: Number(minor),
    patch: Number(patch),
    raw: version as SemVer,
  };
}

export function isValidVersion(version: string): version is SemVer {
  return SEMVER_RE.test(version);
}

/**
 * Compare two semantic versions.
 * Returns negative if a < b, 0 if equal, positive if a > b.
 */
export function compareVersions(a: SemVer, b: SemVer): number {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  if (pa.major !== pb.major) return pa.major - pb.major;
  if (pa.minor !== pb.minor) return pa.minor - pb.minor;
  return pa.patch - pb.patch;
}

/**
 * Classify the change level between two versions.
 */
export function classifyChange(from: SemVer, to: SemVer): ChangeLevel {
  const pa = parseVersion(from);
  const pb = parseVersion(to);
  if (pa.major !== pb.major) return "major";
  if (pa.minor !== pb.minor) return "minor";
  return "patch";
}

export function bump(version: SemVer, level: ChangeLevel): SemVer {
  const p = parseVersion(version);
  switch (level) {
    case "major":
      return `${p.major + 1}.0.0` as SemVer;
    case "minor":
      return `${p.major}.${p.minor + 1}.0` as SemVer;
    case "patch":
      return `${p.major}.${p.minor}.${p.patch + 1}` as SemVer;
  }
}

export function maxVersion(versions: SemVer[]): SemVer {
  if (versions.length === 0) {
    throw new InvalidVersionError("<empty version list>");
  }
  return [...versions].sort(compareVersions).at(-1)!;
}

export function minVersion(versions: SemVer[]): SemVer {
  if (versions.length === 0) {
    throw new InvalidVersionError("<empty version list>");
  }
  return [...versions].sort(compareVersions)[0]!;
}
