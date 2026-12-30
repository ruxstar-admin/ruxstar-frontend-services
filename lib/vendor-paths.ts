/** The pages where a business's orders, stock and bookings are worked on. Its team uses them too, so they sit outside /vendor. */
const DESKS = ["/store", "/desk", "/beds", "/board"] as const;

const within = (path: string, root: string) => path === root || path.startsWith(`${root}/`);

/** A vendor is still in their portal on these, so its switch stays on and its menu stays beside the page. */
export const inPortal = (path: string) => within(path, "/vendor") || DESKS.some((d) => within(path, d));
