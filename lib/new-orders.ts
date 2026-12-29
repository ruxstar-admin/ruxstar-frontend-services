/** "Accept within 5 h 12 min". */
export function acceptWithin(acceptBy: string, now: number): string {
  const minutes = Math.floor((new Date(acceptBy).getTime() - now) / 60_000);
  if (minutes < 1) return "Accept it now, or it’s cancelled and refunded";
  const text = minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  return `Accept within ${text}`;
}

export const newOrderTitle = (o: { orderNo: number; shop: string }, count: number) =>
  `New order #${o.orderNo} · ${o.shop}${count > 1 ? ` and ${count - 1} more` : ""}`;
