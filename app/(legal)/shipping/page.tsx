import type { Metadata } from "next";
import Link from "next/link";
import styles from "../legal.module.css";

export const metadata: Metadata = {
  title: "Shipping & delivery policy · Ruxstar",
  description: "Where Ruxstar delivers print, local shop and grocery orders, what it costs, how long it takes, and what to do if something goes wrong.",
};

export default function ShippingPage() {
  return (
    <article className={styles.article}>
      <h1 className={styles.title}>Shipping &amp; delivery policy</h1>
      <p className={styles.updated}>Last updated 30 December 2026</p>
      <p className={styles.lede}>
        Ruxstar delivers three kinds of orders: print orders, local shop orders and grocery orders. A Ruxstar delivery partner, a courier company
        or the shop&apos;s own team brings them, or you pick them up from the shop. This page explains how that works.
      </p>

      <h2>Where we deliver</h2>
      <ul>
        <li>Local shops and grocery stores deliver within their own city. Some deliver only up to a set distance from the shop, which they show.</li>
        <li>Print shops deliver to the cities listed on their page.</li>
        <li>If a shop doesn&apos;t deliver to your address, checkout tells you before you pay.</li>
        <li>We deliver only within India. We do not ship outside India.</li>
      </ul>

      <h2>Who delivers it</h2>
      <ul>
        <li>
          <strong>A Ruxstar delivery partner.</strong> Your order page shows the partner&apos;s name and phone number once they take
          the order.
        </li>
        <li>
          <strong>A courier company.</strong> Some print and local shop orders go by courier. Your order page shows the courier&apos;s name, the tracking number and a
          tracking link. Grocery orders never go by courier.
        </li>
        <li>
          <strong>The shop&apos;s own team.</strong> Your order page says someone from the shop is bringing it.
        </li>
        <li>
          <strong>Pickup.</strong> Many local shops let you collect the order yourself. Your order page shows the shop&apos;s address
          and directions, and tells you when it&apos;s ready. There is no delivery fee for pickup.
        </li>
      </ul>

      <h2>Delivery fees</h2>
      <p>
        Each shop sets its own delivery fee, up to the most Ruxstar allows. It is often a base fee plus a charge for each km after
        the first few, and some shops deliver free. The fee for your address is shown at checkout, before you pay.
      </p>
      <ul>
        <li>
          <strong>By courier:</strong> when checkout lets you choose a courier, you pay the price shown for the one you pick.
        </li>
        <li>
          <strong>Free delivery:</strong> when a shop delivers free, checkout shows no delivery fee and the shop bears the cost.
        </li>
        <li>
          <strong>Pickup:</strong> no delivery fee.
        </li>
      </ul>

      <h2>How long it takes</h2>
      <ul>
        <li>
          <strong>Print orders:</strong> each print shop shows how long it usually takes to get an order ready, and some do it the
          same day. Once the shop accepts your order, the order page shows the date it should be ready. It is sent out for delivery
          when it&apos;s ready.
        </li>
        <li>
          <strong>Local shop orders:</strong> the shop accepts, packs and sends out your order. The shop has to accept a paid order
          within a few hours (usually 6), or it is cancelled and refunded. Ruxstar does not set a fixed delivery time; it depends on
          the shop and how far you are.
        </li>
        <li>
          <strong>Grocery orders:</strong> you pick a delivery window at checkout, such as 7 am to 9 am tomorrow, or &ldquo;as soon
          as possible&rdquo; when the store offers it and is open. Each window takes a set number of orders and closes a little before
          it starts; a full window can&apos;t be picked. The store has to accept a paid order within a couple of hours (usually 2), or
          it is cancelled and refunded.
        </li>
        <li>You can follow every step on the order page in the app or on the website, and we notify you as it moves.</li>
      </ul>

      <h2>When it reaches you</h2>
      <ul>
        <li>
          <strong>Ruxstar delivery partner:</strong> your order page shows a 4-digit drop code. Give it only when you have the order in your hands. The partner
          needs the code, and a photo of the parcel at your door, to mark it delivered.
        </li>
        <li>
          <strong>Courier company:</strong> there is no Ruxstar code. The courier follows its own steps and may ask for its own code or a signature. We can&apos;t
          promise a photo.
        </li>
        <li>
          <strong>The shop&apos;s own team:</strong> if your order page shows a drop code, give it only when you have the order. If it shows none, the shop marks the
          order delivered itself.
        </li>
      </ul>

      <h2>If a delivery fails</h2>
      <ul>
        <li>The person delivering may call you if they can&apos;t find the address or reach you.</li>
        <li>
          If they can&apos;t hand it over, they take the order back to the shop. The shop then arranges another delivery or contacts
          you.
        </li>
        <li>A courier may try again on another day before the parcel goes back to the shop.</li>
        <li>
          If the address or phone number you gave was wrong, or nobody was there to take it, sending it again can cost another delivery fee. We tell you the amount
          first.
        </li>
        <li>If an order is lost on the way, you get everything back, including the delivery fee and the Ruxstar fee.</li>
        <li>
          If your order is late, open it and choose <strong>Get help with this delivery</strong>. We answer late orders first. If a print order hasn&apos;t arrived
          after its ready date, you can also report it from the order page.
        </li>
      </ul>

      <h2>Damaged, wrong or missing items</h2>
      <p>
        Check your order when it arrives. If something is damaged, wrong or missing, tell us from the order page as soon as you can.
        Print problems can be reported within 48 hours of delivery, and local shops that take returns accept them within their return
        window. If the shop doesn&apos;t take returns, contact us. What you get back is explained in our{" "}
        <Link href="/refunds">Refund &amp; cancellation policy</Link>.
      </p>

      <h2>Things we don&apos;t ship</h2>
      <p>
        Event tickets, coaching classes, turf and ground slots, PG and hostel stays, salon and clinic appointments, function hall
        bookings and gym memberships are bookings, not goods. Nothing is shipped for them. Your tickets, class details and booking confirmations are in the Ruxstar app and on
        ruxstar.com as soon as you pay.
      </p>

      <h2>Questions</h2>
      <p>
        Message us from <strong>Help &amp; support</strong> in the app, or email{" "}
        <a href="mailto:admin@ruxstar.com">admin@ruxstar.com</a> with your order number. More ways to reach us are on{" "}
        <Link href="/contact">Contact us</Link>.
      </p>
    </article>
  );
}
