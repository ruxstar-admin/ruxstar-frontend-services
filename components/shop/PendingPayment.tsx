import order from "./order.module.css";

/** In place of Pay while the bank decides on the last attempt. The page looks again by itself. */
export function PendingPayment() {
  return (
    <div className={order.news} role="status">
      <strong>Waiting for your bank</strong>
      <p className={order.small}>
        Your payment is still being confirmed, so please don’t pay again. This page updates by itself. If it doesn’t go through, you can try again here.
      </p>
    </div>
  );
}
