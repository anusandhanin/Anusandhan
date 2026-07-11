/**
 * Community derivation (P23.1).
 *
 * Communities are derived from profile fields (institution, city, state).
 * Membership persistence happens via the sync_profile_communities trigger.
 */

export type CommunityKind =
  | "college"
  | "university"
  | "school"
  | "institute"
  | "department"
  | "city"
  | "state";

export interface DerivedCommunity {
  kind: CommunityKind;
  name: string;
  slug: string;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function deriveCommunities(profile: {
  institution_name?: string | null;
  institution_kind?: string | null;
  city?: string | null;
  state?: string | null;
}): DerivedCommunity[] {
  const out: DerivedCommunity[] = [];
  const kinds: CommunityKind[] = [
    "college",
    "university",
    "school",
    "institute",
    "department",
  ];
  if (profile.institution_name) {
    const kind = (kinds.includes(profile.institution_kind as CommunityKind)
      ? (profile.institution_kind as CommunityKind)
      : "institute") as CommunityKind;
    out.push({
      kind,
      name: profile.institution_name,
      slug: slugify(`${kind}-${profile.institution_name}`),
    });
  }
  if (profile.city) {
    out.push({ kind: "city", name: profile.city, slug: slugify(`city-${profile.city}`) });
  }
  if (profile.state) {
    out.push({ kind: "state", name: profile.state, slug: slugify(`state-${profile.state}`) });
  }
  return out;
}
