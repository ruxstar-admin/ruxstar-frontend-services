import type { Metadata } from "next";
import Link from "next/link";
import { API_URL } from "@/lib/api/client";
import { ButtonLink } from "@/components/ui";
import styles from "../legal.module.css";

export const metadata: Metadata = {
  title: "Sell on Ruxstar · How it works",
  description: "Who can sell on Ruxstar, what you need, what it costs, and the steps from sign-up to your first payout.",
};

export const revalidate = 3600;

interface PrintTerms {
  commissionBps: number;
  payoutFee: number;
  minPayout: number;
}

/** Ruxstar's current print terms, so this page never shows an old rate. Null when they can't be read. */
async function printTerms(): Promise<PrintTerms | null> {
  try {
    const res = await fetch(`${API_URL}/v1/pod/terms`, { headers: { "X-Client": "web" }, next: { revalidate } });
    return res.ok ? ((await res.json()) as { data: PrintTerms }).data : null;
  } catch {
    return null;
  }
}

const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0 })}`;

export default async function SellPage() {
  const terms = await printTerms();
  return (
    <article className={styles.article}>
      <h1 className={styles.title}>Sell on Ruxstar</h1>
      <p className={styles.lede}>Take orders and bookings online, see every payment, and get paid to your bank. Here is who can sell, what you need and what it costs.</p>
      <p>
        <ButtonLink href="/signup?next=%2Fvendor%2Fbusinesses%2Fnew" size="lg" data-button>
          Create an account
        </ButtonLink>
      </p>
      <p>
        Already on Ruxstar? <Link href="/signin?next=%2Fvendor">Sign in to your vendor portal</Link>.
      </p>

      <h2>Who can sell</h2>
      <ul>
        <li>Print shops, local shops and grocery stores.</li>
        <li>Event organisers, coaching classes and freelancers.</li>
        <li>Sports grounds, gyms, salons, clinics, function halls, PGs and hostels.</li>
        <li>You own or run the business. One person can add up to 10 businesses.</li>
      </ul>

      <h2>What you need</h2>
      <ul>
        <li>
          <strong>To prove who you are:</strong> Aadhaar through DigiLocker, your PAN and a selfie.
        </li>
        <li>
          <strong>For the business:</strong> its name, address, phone number and a photo.
        </li>
        <li>
          <strong>To be paid:</strong> a bank account or UPI ID. We check it before we pay you.
        </li>
        <li>
          <strong>GSTIN:</strong> add it if you have one. Some kinds of business can&apos;t open without it, and we tell you while you set up.
        </li>
      </ul>

      <h2>What it costs</h2>
      <ul>
        <li>Signing up and listing are free.</li>
        <li>
          Ruxstar keeps a commission from each sale.
          {terms ? ` For print shops it is ${terms.commissionBps / 100}% of your price now. For other kinds of business, ` : " "}
          <Link href="/contact">{terms ? "ask us" : "Ask us"}</Link> for the rate before you start. Each sale in your portal shows what we kept.
        </li>
        {terms && <li>{`You can withdraw from ${rupees(terms.minPayout)}. Each withdrawal costs ${rupees(terms.payoutFee)}.`}</li>}
        <li>Customers may pay Ruxstar a small platform fee on top of your price. It isn&apos;t taken from you.</li>
      </ul>

      <h2>The steps</h2>
      <ol>
        <li>Create your account with your mobile number.</li>
        <li>Verify your identity. You do this once.</li>
        <li>Add your business, what you offer and your prices.</li>
        <li>Add your bank account or UPI ID.</li>
        <li>Open it. Customers can find and pay you.</li>
      </ol>

      <h2>What we ask of you</h2>
      <ul>
        <li>Accept or turn down orders in time. Orders you don&apos;t answer are cancelled and refunded.</li>
        <li>Pack goods well, and have them ready and labelled with the order number when the rider or courier comes.</li>
        <li>Hand an order only to the person shown on it. If nobody comes, or a rider refuses it, tell us from the order.</li>
        <li>Take back what your return rule allows. Refunds for returns and for orders that went wrong come out of that sale&apos;s money.</li>
        <li>Your money for a sale is released after the customer&apos;s time to report a problem or return it has passed.</li>
      </ul>

      <h2>Questions</h2>
      <p>
        Write to us from <Link href="/contact">Contact us</Link>. Cancellations and refunds are in our <Link href="/refunds">Refund &amp; cancellation policy</Link>, and deliveries in our{" "}
        <Link href="/shipping">Shipping &amp; delivery policy</Link>.
      </p>
    </article>
  );
}
