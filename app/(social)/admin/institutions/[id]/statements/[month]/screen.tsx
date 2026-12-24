"use client";

import { Needs } from "@/components/admin/AdminFrame";
import { Failed, styles } from "@/components/admin/parts";
import { StatementView } from "@/components/institutions/StatementView";
import { ButtonLink, Icon, Skeleton } from "@/components/ui";
import { useLoad } from "@/components/vendor/use-load";
import { consoleStatement } from "@/lib/api/institutions";
import { monthText } from "@/lib/institutions";

/** One month of an institution's shares and clawbacks, with the students who bought. */
export function ConsoleStatementScreen({ id, month }: { id: string; month: string }) {
  const { data, error, reload } = useLoad(() => consoleStatement(id, month), `${id}/${month}`);
  return (
    <Needs need="institutions.view">
      <div className={styles.page}>
        <div>
          <ButtonLink href={`/admin/institutions/${id}`} variant="ghost" icon={<Icon name="arrow-left" size={18} />}>
            Institution
          </ButtonLink>
        </div>
        <h1 className={styles.title}>{monthText(month)}</h1>
        {error && !data ? <Failed error={error} onRetry={reload} /> : !data ? <Skeleton height={320} radius={16} /> : <StatementView statement={data} rules />}
      </div>
    </Needs>
  );
}
