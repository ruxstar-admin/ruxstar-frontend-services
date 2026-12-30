import { ButtonLink, Icon } from "@/components/ui";
import type { ContextType } from "@/lib/api/support";
import { contactSupport } from "@/lib/support";
import styles from "@/components/shop/order.module.css";

/** Help for an order that hasn't arrived yet. Ruxstar answers late ones first. Same as the app. */
export function DeliveryHelp({ type, id, orderNo }: { type: ContextType; id: string; orderNo: number }) {
  return (
    <div className={styles.news}>
      <strong>Is your order late, or is something wrong with the delivery?</strong>
      <p className={styles.small}>Tell us here. We answer late orders first.</p>
      <ButtonLink href={contactSupport("delivery", { type, id, label: `Order #${orderNo}` })} variant="secondary" icon={<Icon name="chat" size={16} />}>
        Get help with this delivery
      </ButtonLink>
    </div>
  );
}
