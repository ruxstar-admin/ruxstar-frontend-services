import type { Statement, StatementEntry } from "@/lib/api/institutions";
import { money } from "@/lib/api/shops";
import { moduleLabel, plural, signedMoney } from "@/lib/institutions";
import vendor from "@/components/vendor/vendor.module.css";
import styles from "./institutions.module.css";

const dayText = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

function EntryRow({ entry: e }: { entry: StatementEntry }) {
  return (
    <li className={vendor.row}>
      <span className={vendor.rowText}>
        <span className={vendor.rowTitle}>{`${moduleLabel(e.module)}${e.kind === "clawback" ? " refund" : ""}`}</span>
        <span className={vendor.muted}>
          {[e.student?.name, `bought ${dayText(e.purchasedAt)}`, `${e.percent}% of ${money(e.commission)} commission`].filter(Boolean).join(" · ")}
        </span>
      </span>
      <span className={styles.amount} data-minus={e.amount < 0 ? true : undefined}>
        {signedMoney(e.amount)}
      </span>
    </li>
  );
}

/** A month's totals and every share and clawback in it. Student names show for the Ruxstar team only. */
export function StatementView({ statement }: { statement: Statement }) {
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
          <div>
            <dt>Total</dt>
            <dd data-big>{signedMoney(totals.net)}</dd>
          </div>
        </dl>
        <p className={vendor.faint}>
          {statement.status === "closed"
            ? `Closed${statement.closedAt ? ` on ${dayText(statement.closedAt)}` : ""}. Its total moved to the balance ready to pay out.`
            : "Still open. Its total moves to the balance ready to pay out after the month ends."}
        </p>
      </section>
      <h2 className={vendor.section}>{plural(totals.count, "entry", "entries")}</h2>
      {statement.entries.length === 0 ? (
        <p className={vendor.muted}>Nothing this month.</p>
      ) : (
        <ul className={vendor.rows}>
          {statement.entries.map((e) => (
            <EntryRow key={e.id} entry={e} />
          ))}
        </ul>
      )}
    </>
  );
}
