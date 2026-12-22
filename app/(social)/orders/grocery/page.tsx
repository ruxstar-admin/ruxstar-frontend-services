import { redirect } from "next/navigation";

type Props = { searchParams: Promise<{ order?: string }> };

/** The checkout page sends the customer back here with `?order=<id>`. */
export default async function GroceryOrdersReturn({ searchParams }: Props) {
  const { order } = await searchParams;
  if (order && /^[a-f\d]{24}$/i.test(order)) redirect(`/orders/grocery/${order}?fresh=1`);
  redirect("/orders?tab=grocery");
}
