import { signedIn } from "./account";
import { API_URL, api, unwrap, withActionKey } from "./client";
import type { paths } from "./schema";
import type { Page } from "./social";

type Json<P extends keyof paths, M extends keyof paths[P]> = paths[P][M] extends {
  responses: { 200: { content: { "application/json": infer B } } };
}
  ? B
  : never;

export type Community = Json<"/v1/social/communities/{id}", "get">["data"];
export type CommunityRole = NonNullable<Community["myRole"]>;
export type CommunityKind = Community["kind"];
export type College = NonNullable<Community["college"]>;
export type CommunityMember = Json<"/v1/social/communities/{id}/members", "get">["data"][number];
/** After joining. `requested`: a college's representatives still have to link you as its student. */
export type Joined = Json<"/v1/social/communities/{id}/join", "post">["data"];
/** A student's idea for a club in their college, which its representatives approve with a head or turn down. */
export type ClubProposal = Json<"/v1/social/communities/{id}/club-proposals", "get">["data"][number];
export type ProposalStatus = ClubProposal["status"];
/** A club's money as its college writes it down. No money moves through Ruxstar. */
export type ClubBudget = Json<"/v1/social/communities/{id}/budget", "get">["data"];
export type ClubMoney = Json<"/v1/social/communities/{id}/budget/entries", "get">["data"][number];
export type Ambassador = Community["ambassadors"][number];
export const CLUB_HEADS_MAX = 5;
/** Only read for a college community. */
export type CollegeJoin = NonNullable<NonNullable<paths["/v1/social/communities/{id}/join"]["post"]["requestBody"]>["content"]["application/json"]>;

export const COMMUNITY_NAME_MIN = 3;
export const COMMUNITY_NAME_MAX = 60;
export const COMMUNITY_ABOUT_MAX = 500;

export const ROLE_LABEL: Record<CommunityRole, string> = { admin: "Admin", poster: "Can post", member: "Member" };

/** Admins and the members they let post can post; everyone else reads. */
export const canPost = (role: CommunityRole | null | undefined) => role === "admin" || role === "poster";

/** What an admin can change someone with `role` to, in the order the menu shows them. */
export const roleChanges = (role: CommunityRole): { role: CommunityRole; title: string }[] =>
  (
    [
      { role: "admin", title: "Make admin" },
      { role: "poster", title: "Let them post" },
      { role: "member", title: role === "admin" ? "Remove as admin" : "Stop them posting" },
    ] as const
  ).filter((c) => c.role !== role);

const toPage = <T>(envelope: { data: T[]; meta: { nextCursor?: string | null } }): Page<T> => ({
  items: envelope.data,
  nextCursor: envelope.meta.nextCursor ?? null,
});

const id = (value: string) => ({ params: { path: { id: value } } });
const member = (communityId: string, userId: string) => ({ params: { path: { id: communityId, userId } } });
const keyed = (key: string) => ({ headers: { "Idempotency-Key": key } });

/** Communities whose name starts with `q`, newest first, of one kind or all; all of them without `q`. Signed out works too. */
export const findCommunities = async (q: string, kind: CommunityKind | null, cursor?: string) =>
  toPage(
    await unwrap(
      api.GET("/v1/social/communities", { params: { query: { ...(q.trim() ? { q: q.trim() } : {}), ...(kind ? { kind } : {}), cursor } } }),
    ),
  );

/** The ones you are in, the one you joined last first. */
export const myCommunities = async (cursor?: string) =>
  toPage(await signedIn(() => unwrap(api.GET("/v1/social/communities/mine", { params: { query: { cursor } } }))));

export const getCommunity = async (communityId: string) => (await unwrap(api.GET("/v1/social/communities/{id}", id(communityId)))).data;

/** You become its admin. */
export const createCommunity = (body: { name: string; about?: string }) =>
  withActionKey("community-create", body, async (key) => (await signedIn(() => unwrap(api.POST("/v1/social/communities", { body, ...keyed(key) })))).data);

/** Admins only. Its address stays as it was made. A college community is edited through its institution. */
export const updateCommunity = async (communityId: string, body: { name?: string; about?: string }) =>
  (await signedIn(() => unwrap(api.PATCH("/v1/social/communities/{id}", { ...id(communityId), body })))).data;

/** A club is only for its college's students and representatives. Joining a college asks its representatives to link you. */
export const joinCommunity = (communityId: string, body: CollegeJoin = {}) =>
  withActionKey("community-join", { communityId, body }, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/social/communities/{id}/join", { ...id(communityId), body, ...keyed(key) })))).data,
  );

/**
 * When you are its last member and its admin, this closes the community. On a college it ends your student link (and
 * your clubs) or withdraws your request; its representatives can't leave.
 */
export const leaveCommunity = (communityId: string) =>
  withActionKey("community-leave", communityId, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/social/communities/{id}/leave", { ...id(communityId), ...keyed(key) })))).data,
  );

export const communityPosts = async (communityId: string, cursor?: string) =>
  toPage(await unwrap(api.GET("/v1/social/communities/{id}/posts", { params: { path: { id: communityId }, query: { cursor } } })));

/** Its posts its admins marked as announcements, newest first. */
export const communityAnnouncements = async (communityId: string, cursor?: string) =>
  toPage(await unwrap(api.GET("/v1/social/communities/{id}/announcements", { params: { path: { id: communityId }, query: { cursor } } })));

export const communityMembers = async (communityId: string, cursor?: string) =>
  toPage(await unwrap(api.GET("/v1/social/communities/{id}/members", { params: { path: { id: communityId }, query: { cursor } } })));

/** A college's clubs, newest first. */
export const communityClubs = async (communityId: string, cursor?: string) =>
  toPage(await unwrap(api.GET("/v1/social/communities/{id}/clubs", { params: { path: { id: communityId }, query: { cursor } } })));

/** A college's admins only, while it isn't on hold. */
export const startCommunityClub = (communityId: string, body: { name: string; about?: string }) =>
  withActionKey("community-club", { communityId, body }, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/social/communities/{id}/clubs", { ...id(communityId), body, ...keyed(key) })))).data,
  );

/** Its verified representatives see every proposal; a student only their own. */
export const clubProposals = async (communityId: string, status: ProposalStatus | null, cursor?: string) =>
  toPage(
    await signedIn(() =>
      unwrap(api.GET("/v1/social/communities/{id}/club-proposals", { params: { path: { id: communityId }, query: { ...(status ? { status } : {}), cursor } } })),
    ),
  );

/** A college's linked students only, one pending proposal at a time. Its representatives start clubs themselves. */
export const proposeClub = (communityId: string, body: { name: string; about?: string }) =>
  withActionKey("club-propose", { communityId, body }, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/social/communities/{id}/club-proposals", { ...id(communityId), body, ...keyed(key) })))).data,
  );

/** Makes the club with `headId` (the proposer when left out) as its head. Verified representatives only. */
export const approveClubProposal = (communityId: string, proposalId: string, headId?: string) =>
  withActionKey("club-proposal-approve", { communityId, proposalId, headId }, async (key) =>
    (
      await signedIn(() =>
        unwrap(
          api.POST("/v1/social/communities/{id}/club-proposals/{proposalId}/approve", {
            params: { path: { id: communityId, proposalId } },
            body: headId ? { headId } : {},
            ...keyed(key),
          }),
        ),
      )
    ).data,
  );

/** The proposer is told, with the reason, and can propose again. */
export const rejectClubProposal = (communityId: string, proposalId: string, reason?: string) =>
  withActionKey("club-proposal-reject", { communityId, proposalId }, async (key) =>
    (
      await signedIn(() =>
        unwrap(
          api.POST("/v1/social/communities/{id}/club-proposals/{proposalId}/reject", {
            params: { path: { id: communityId, proposalId } },
            body: reason ? { reason } : {},
            ...keyed(key),
          }),
        ),
      )
    ).data,
  );

/** A club's heads, its admins, the one made head last first. Anyone can read them; NOT_FOUND for anything but a club. */
export const clubHeads = async (clubId: string) => (await unwrap(api.GET("/v1/social/communities/{id}/heads", id(clubId)))).data;

/** A club's heads from now on, its admins: 1 to 5 of its college's linked students or verified representatives. Those representatives only. */
export const setClubHeads = async (clubId: string, userIds: string[]) =>
  (await signedIn(() => unwrap(api.PUT("/v1/social/communities/{id}/heads", { ...id(clubId), body: { userIds } })))).data;

/** Its heads and its college's verified representatives only. */
export const clubBudget = async (clubId: string) => (await signedIn(() => unwrap(api.GET("/v1/social/communities/{id}/budget", id(clubId))))).data;

export const clubMoney = async (clubId: string, cursor?: string) =>
  toPage(await signedIn(() => unwrap(api.GET("/v1/social/communities/{id}/budget/entries", { params: { path: { id: clubId }, query: { cursor } } }))));

/** `budget` for the college's representatives, `spent` for the club's heads too. */
export const addClubMoney = (clubId: string, body: { kind: ClubMoney["kind"]; amount: number; note: string }) =>
  withActionKey("club-money", { clubId, body }, async (key) =>
    (await signedIn(() => unwrap(api.POST("/v1/social/communities/{id}/budget/entries", { ...id(clubId), body, ...keyed(key) })))).data,
  );

export const removeClubMoney = async (clubId: string, entryId: string) =>
  (await signedIn(() => unwrap(api.DELETE("/v1/social/communities/{id}/budget/entries/{entryId}", { params: { path: { id: clubId, entryId } } })))).data;

/** Admins only. A community always keeps one admin; a college's admins are its verified representatives. */
export const setMemberRole = (communityId: string, userId: string, role: CommunityRole) =>
  signedIn(() => unwrap(api.PUT("/v1/social/communities/{id}/members/{userId}/role", { ...member(communityId, userId), body: { role } })));

/** Admins only, for someone else. */
export const removeMember = (communityId: string, userId: string) =>
  signedIn(() => unwrap(api.DELETE("/v1/social/communities/{id}/members/{userId}", member(communityId, userId))));

/** For server components: anonymous, cached briefly, and null when the community is gone. */
export async function fetchPublicCommunity(communityId: string): Promise<Community | null> {
  if (!/^[a-f0-9]{24}$/.test(communityId)) return null;
  const res = await fetch(`${API_URL}/v1/social/communities/${communityId}`, { headers: { "X-Client": "web" }, next: { revalidate: 60 } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Community lookup failed with ${res.status}`);
  return ((await res.json()) as { data: Community }).data;
}
