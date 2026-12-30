import type { Metadata } from "next";
import { NewVendorCouponScreen } from "./screen";

export const metadata: Metadata = { title: "New coupon · Vendor portal", robots: { index: false } };

type Props = { searchParams: Promise<{ business?: string }> };

export default async function NewVendorCouponPage({ searchParams }: Props) {
  return <NewVendorCouponScreen business={(await searchParams).business} />;
}
