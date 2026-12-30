import type { Metadata } from "next";
import Link from "next/link";
import styles from "../legal.module.css";

/** OWNER TO FILL: the registered business name, address and phone. Empty lines are not shown. */
const COMPANY = { legalName: "", address: "", phone: "" };

export const metadata: Metadata = {
  title: "Contact us · Ruxstar",
  description: "How to reach the Ruxstar team by email, on the website or in the app, and how to get help, cancel, or delete your account.",
};

export default function ContactPage() {
  const registered = Boolean(COMPANY.legalName || COMPANY.address || COMPANY.phone);
  return (
    <article className={styles.article}>
      <h1 className={styles.title}>Contact us</h1>
      <p className={styles.updated}>Last updated 30 December 2026</p>
      <p className={styles.lede}>
        Questions about an order, a refund, your account or a business on Ruxstar? Here is how to reach us. We reply within 2
        working days, and answer late deliveries first.
      </p>

      <h2>Email</h2>
      <p>
        Write to <a href="mailto:admin@ruxstar.com">admin@ruxstar.com</a>. If it&apos;s about an order or booking, include its
        number, and send it from the email address on your account if you can. Email works even if you can&apos;t sign in.
      </p>

      <h2>On the website</h2>
      <ol>
        <li>
          <Link href="/signin?next=%2Fsupport">Sign in</Link> and open <Link href="/support">Help &amp; support</Link>.
        </li>
        <li>
          Click <strong>Message support</strong>, tell us what happened and send it. Our replies show up in the same place.
        </li>
      </ol>

      <h3>Get help with an order</h3>
      <ol>
        <li>
          Open <Link href="/orders">Your orders</Link>, choose <strong>Print</strong>, <strong>Shops</strong>, <strong>Grocery</strong>{" "}
          or <strong>Freelance</strong>, and open the order.
        </li>
        <li>
          If it is still on its way, click <strong>Get help with this delivery</strong>. We answer late orders first.
        </li>
        <li>
          On any other print order, click <strong>Get help with this order</strong>. If something is wrong with it, click{" "}
          <strong>Report a problem</strong>.
        </li>
        <li>For any other order, message us from Help &amp; support with its order number.</li>
      </ol>

      <h3>Cancel an order or booking</h3>
      <ol>
        <li>
          Open the order from <Link href="/orders">Your orders</Link>. For tickets, classes, stays and other bookings, open{" "}
          <Link href="/discover">Discover</Link> and pick yours at the top.
        </li>
        <li>
          Click <strong>Cancel order</strong> or <strong>Cancel and get a refund</strong>. On some bookings the button shows the
          amount you get back.
        </li>
        <li>Check what comes back, then confirm. If there is no cancel button, it can no longer be cancelled online: message us.</li>
      </ol>

      <h3>Check a refund</h3>
      <p>
        Open the order or booking to see its refund. Refunds go back to how you paid, usually within 5 to 7 working days. The rules
        for each kind of order are in the <Link href="/refunds">Refund &amp; cancellation policy</Link>.
      </p>

      <h3>Delete your account</h3>
      <ol>
        <li>
          Sign in and open <Link href="/account#delete">your account</Link>.
        </li>
        <li>
          Under <strong>Delete account</strong>, click <strong>Delete account</strong>, enter your password and click{" "}
          <strong>Delete account</strong> again.
        </li>
      </ol>

      <h2>In the Ruxstar app</h2>
      <ol>
        <li>Open the Ruxstar app and sign in.</li>
        <li>
          Go to the <strong>Profile</strong> tab and tap the <strong>Settings</strong> (gear) icon at the top.
        </li>
        <li>
          Tap <strong>Help &amp; support</strong> and send us a message. Our replies show up in the same place.
        </li>
      </ol>
      <p>
        <strong>Help &amp; support</strong> also opens your orders, where you can cancel one or see its refund.
      </p>

      <h2>If you are not happy with our answer</h2>
      <ol>
        <li>Reply on the same help request, so nothing gets lost. A solved request opens again when you reply before its date.</li>
        <li>
          Still not settled? Email <a href="mailto:admin@ruxstar.com">admin@ruxstar.com</a> with &ldquo;Complaint&rdquo; and your request number (it starts with
          RX-) in the subject. Someone senior looks at it.
        </li>
        <li>We tell you we have it within 48 hours, and aim to settle it within one month.</li>
      </ol>
      <p>This works the same for customers, businesses and delivery partners.</p>

      {registered && (
        <>
          <h2>Registered business</h2>
          <ul>
            {COMPANY.legalName && <li>{COMPANY.legalName}</li>}
            {COMPANY.address && <li>{COMPANY.address}</li>}
            {COMPANY.phone && (
              <li>
                <a href={`tel:${COMPANY.phone.replace(/\s/g, "")}`}>{COMPANY.phone}</a>
              </li>
            )}
          </ul>
        </>
      )}

      <h2>Useful pages</h2>
      <ul>
        <li>
          <Link href="/refunds">Refund &amp; cancellation policy</Link>
        </li>
        <li>
          <Link href="/shipping">Shipping &amp; delivery policy</Link>
        </li>
        <li>
          <Link href="/delete-account">Delete your account</Link>
        </li>
        <li>
          <Link href="/privacy">Privacy Policy</Link> and <Link href="/terms">Terms of Service</Link>
        </li>
      </ul>
    </article>
  );
}
