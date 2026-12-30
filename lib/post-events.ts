/** Events a post can still link to: published, and not over. */
export const openEvents = (events: { id: string; title: string; status: string; endsAt: string }[]) =>
  events.filter((e) => e.status === "live" && Date.parse(e.endsAt) > Date.now()).map(({ id, title }) => ({ id, title }));
