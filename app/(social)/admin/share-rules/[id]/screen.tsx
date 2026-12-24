"use client";

import { Needs } from "@/components/admin/AdminFrame";
import { styles } from "@/components/admin/parts";
import { ButtonLink, Icon } from "@/components/ui";
import { RuleDetail } from "../rule";

/** One share rule with its versions, opened from a statement. */
export function ShareRuleScreen({ id }: { id: string }) {
  return (
    <Needs need="institutions.view">
      <div className={styles.page}>
        <div>
          <ButtonLink href="/admin/share-rules" variant="ghost" icon={<Icon name="arrow-left" size={18} />}>
            Share rules
          </ButtonLink>
        </div>
        <h1 className={styles.title}>Share rule</h1>
        <RuleDetail id={id} />
      </div>
    </Needs>
  );
}
