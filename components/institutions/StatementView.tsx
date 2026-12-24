import Link from "next/link";
import { SCOPE_LABEL } from "@/lib/api/colleges";
import type { Statement, StatementEntry } from "@/lib/api/institutions";
import { money } from "@/lib/api/shops";
import { moduleLabel, plural, signedMoney } from "@/lib/institutions";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "./institutions.module.css";

const dayText = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

function EntryRow({ entry: e, rules }: { entry: StatementEntry; rules: boolean }) {
  const tickets = e.kind === "tickets" && e.event;
  return (
    <li className={vendor.row}>
      <span className={vendor.rowText}>
        <span className={vendor.rowTitle}>
          {tickets ? `Tickets: ${tickets.title}` : `${moduleLabel(e.module)}${e.kind === "clawback" ? " refund" : ""}`}
        </span>
        <span className={vendor.muted}>
          {tickets
            ? [tickets.community.name, `Booking #${tickets.orderNo}`, e.student?.name, `booked ${dayText(e.purchasedAt)}`].filter(Boolean).join(" · ")
            : [e.student?.name, `bought ${dayText(e.purchasedAt)}`, `${e.percent}% of ${money(e.commission)} commission`].filter(Boolean).join(" · ")}
        </span>
        {rules && !tickets && (
          <span className={vendor.faint}>
            {e.rule ? (
              <Link href={`/admin/share-rules/${e.rule.id}`}>
                {`Rule: ${SCOPE_LABEL[e.rule.scope]} ${e.rule.scope === "module" ? moduleLabel(e.rule.value) : e.rule.value}, version ${e.rule.version}`}
              </Link>
            ) : (
              "Rule: the college's own share"
            )}
          </span>
        )}
      </span>
      <span className={styles.amount} data-minus={e.amount < 0 ? true : undefined}>
        {signedMoney(e.amount)}
      </span>
    </li>
  );
}

/**
 * A month's totals and every share, clawback and ticket sale in it. Buyer and student names show for the Ruxstar team only,
 * and with `rules` each share names the share rule version that set its percent.
 */
export function StatementView({ statement, rules = false }: { statement: Statement; rules?: boolean }) {
  const { totals } = statement;
  return (
    <>
      <section className={styles.panel}>
        <dl className={styles.facts}>
          <div>
            <dt>Shares</dt>
            <dd>{money(totals.shares)}</dd>
          </div>
          <div>
            <dt>Taken back for refunds</dt>
            <dd>{money(Math.abs(totals.clawbacks))}</dd>
          </div>
          {totals.tickets !== 0 && (
            <div>
              <dt>Event tickets</dt>
              <dd>{money(totals.tickets)}</dd>
            </div>
          )}
          <div>
            <dt>Total</dt>
            <dd data-big>{signedMoney(totals.net)}</dd>
          </div>
        </dl>
        <p className={vendor.faint}>
          {statement.status === "closed"
            ? `Closed${statement.closedAt ? ` on ${dayText(statement.closedAt)}` : ""}. Its shares moved to the balance ready to pay out.`
            : "Still open. Its shares move to the balance ready to pay out after the month ends."}
          {totals.tickets !== 0 && " Ticket money is ready to pay out as each event ends."}
        </p>
      </section>
      <h2 className={vendor.section}>{plural(totals.count, "entry", "entries")}</h2>
      {statement.entries.length === 0 ? (
        <p className={vendor.muted}>Nothing this month.</p>
      ) : (
        <ul className={vendor.rows}>
          {statement.entries.map((e) => (
            <EntryRow key={e.id} entry={e} rules={rules} />
          ))}
        </ul>
      )}
    </>
  );
}
