"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { useLoad } from "@/components/vendor/use-load";
import { groundOccupancy } from "@/lib/api/turf";
import { occupancyText } from "@/lib/complaints";
import { istToday } from "@/lib/events";
import { dayShort } from "@/lib/stays";
import { addDays } from "@/lib/turf";
import { Failed, Rows, styles } from "./parts";

/** Seven days of slots: booked, closed by the ground, who arrived. */
export function GroundOccupancy({ groundId }: { groundId: string }) {
  const [from, setFrom] = useState(() => istToday());
  const { data, error, reload } = useLoad(() => groundOccupancy(groundId, from), `${groundId}|${from}`);
  return (
    <section className={styles.group}>
      <h2 className={styles.subtitle}>{`Occupancy · ${dayShort(from)} to ${dayShort(addDays(from, 6))}`}</h2>
      {error && !data ? (
        <Failed error={error} onRetry={reload} />
      ) : data?.from !== from ? (
        <Rows count={3} height={48} />
      ) : (
        <ul className={styles.list}>
          {data.days.map((d) => (
            <li key={d.date} className={styles.item}>
              <div className={styles.row}>
                <span className={styles.whoRow}>
                  <span className={styles.name}>{dayShort(d.date)}</span>
                  <span className={`${styles.muted} ${styles.line}`}>
                    {[occupancyText(d), d.blocked ? `${d.blocked} closed by the ground` : null, d.arrived ? `${d.arrived} arrived` : null, d.noShow ? `${d.noShow} didn’t come` : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.actions}>
        <Button variant="ghost" onClick={() => setFrom(addDays(from, -7))}>
          Week before
        </Button>
        <Button variant="ghost" onClick={() => setFrom(addDays(from, 7))}>
          Week after
        </Button>
      </div>
    </section>
  );
}
