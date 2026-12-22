"use client";

import { Managed } from "@/components/institutions/manage";
import { StatementView } from "@/components/institutions/StatementView";
import { Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { institutionStatement } from "@/lib/api/institutions";
import { manageHref, monthText } from "@/lib/institutions";
import vendor from "@/components/vendor/vendor.module.css";

function Body({ id, month }: { id: string; month: string }) {
  const { data, error, reload } = useLoad(() => institutionStatement(id, month), `${id}/${month}`);
  if (error && !data) return <Failed error={error} onRetry={reload} />;
  if (!data) return <Loading rows={4} />;
  return <StatementView statement={data} />;
}

/** One month's shares and clawbacks. */
export function StatementScreen({ id, month }: { id: string; month: string }) {
  return (
    <Managed id={id} back={{ href: manageHref(id, "earnings"), label: "Earnings" }}>
      {() => (
        <>
          <h1 className={vendor.title}>{monthText(month)}</h1>
          <Body id={id} month={month} />
        </>
      )}
    </Managed>
  );
}
