"use client";

import { useState } from "react";
import { Button, ButtonLink, Input, Skeleton, Tag } from "@/components/ui";
import { Empty } from "@/components/social/PostList";
import { Back } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { useApptDesk } from "@/components/appointments/desk";
import { useLive } from "@/components/appointments/TokenBox";
import { useActionKey } from "@/components/turf/desk";
import { formError } from "@/lib/api/account";
import {
  addWalkIn,
  callNext,
  deskQueue,
  pauseQueue,
  setQueueRules,
  tokenAction,
  type ApptModule,
  type DeskQueue,
  type QueueRules,
} from "@/lib/api/appointments";
import { WORDS } from "@/lib/appointments";
import { actionsOf, headText, nextOf, rulesProblem } from "@/lib/queue";
import social from "@/components/social/social.module.css";
import order from "@/components/shop/order.module.css";
import styles from "@/components/turf/turf.module.css";

type Run = (sig: string, action: (key: string) => Promise<unknown>) => Promise<boolean>;
type OneQueue = DeskQueue["queues"][number];

function Queue({ module, queue, can, busy, run }: { module: ApptModule; queue: OneQueue; can: boolean; busy: string | null; run: Run }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [urgent, setUrgent] = useState(false);
  const [note, setNote] = useState("");
  const staffId = queue.staff.id;
  const current = queue.tokens.find((t) => t.status === "called") ?? null;
  const next = nextOf(queue.tokens);
  const shown = queue.tokens.filter((t) => t.status !== "done");
  const badPhone = phone !== "" && !/^[6-9]\d{9}$/.test(phone);

  const add = async () => {
    const body = { staffId, name: name.trim(), ...(phone ? { phone } : {}), ...(urgent ? { urgent } : {}) };
    if (await run(`walk:${JSON.stringify(body)}`, (key) => addWalkIn(module, body, key))) {
      setName("");
      setPhone("");
      setUrgent(false);
    }
  };
  return (
    <section className={styles.deskPanel} aria-label={queue.staff.name}>
      <h2>{queue.staff.name}</h2>
      <span className={order.small}>{headText(queue)}</span>
      {queue.paused && <span className={order.small}>{`On hold: ${queue.paused}`}</span>}
      {can && (
        <div className={order.actions}>
          <Button
            loading={busy === `next:${staffId}`}
            disabled={busy !== null || (!next && !current)}
            onClick={() => void run(`next:${staffId}`, (key) => callNext(module, { staffId, current: current?.id ?? null }, key))}
          >
            {next ? `Call token ${next.number}` : current ? `Finish token ${current.number}` : "Nobody is waiting"}
          </Button>
        </div>
      )}
      {shown.length > 0 && (
        <ul className={styles.courts}>
          {shown.map((t) => (
            <li key={t.id} className={styles.court}>
              <div className={styles.courtHead}>
                <span className={styles.courtName}>{`${t.number}. ${t.name}`}</span>
                {t.status === "called" ? <Tag tone="solid">With you now</Tag> : t.status === "skipped" ? <Tag>Skipped</Tag> : t.urgent ? <Tag>Urgent</Tag> : null}
              </div>
              <span className={order.small}>
                {t.online ? "Took a token online" : "Walk-in"}
                {t.phone && (
                  <>
                    {" · "}
                    <a href={`tel:${t.phone}`}>{`Call ${t.phone}`}</a>
                  </>
                )}
              </span>
              {can && (
                <div className={order.actions}>
                  {actionsOf(t).map((a) => (
                    <Button
                      key={a.action}
                      variant="ghost"
                      loading={busy === `${a.action}:${t.id}`}
                      disabled={busy !== null}
                      onClick={() => void run(`${a.action}:${t.id}`, (key) => tokenAction(module, t.id, a.action, key))}
                    >
                      {a.label}
                    </Button>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {can && (
        <>
          <Input label="Add a walk-in: name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          <Input
            label="Phone (optional)"
            inputMode="numeric"
            value={phone}
            maxLength={10}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
            error={badPhone ? "Enter a 10-digit mobile number." : undefined}
          />
          <label className={order.small}>
            <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} /> Urgent: see them before everyone waiting
          </label>
          <div className={order.actions}>
            <Button variant="secondary" disabled={!name.trim() || badPhone || busy !== null} loading={busy?.startsWith("walk:") ?? false} onClick={() => void add()}>
              Add walk-in
            </Button>
          </div>
          {queue.paused ? (
            <div className={order.actions}>
              <Button variant="secondary" disabled={busy !== null} onClick={() => void run(`pause:${staffId}:`, (key) => pauseQueue(module, { staffId, paused: null }, key))}>
                Carry on
              </Button>
            </div>
          ) : (
            <>
              <Input label="Late or on a break? Tell people waiting" value={note} maxLength={80} placeholder="Like “Back at 5 pm”" onChange={(e) => setNote(e.target.value)} />
              <div className={order.actions}>
                <Button
                  variant="secondary"
                  disabled={note.trim().length < 2 || busy !== null}
                  onClick={() => void run(`pause:${staffId}:${note}`, (key) => pauseQueue(module, { staffId, paused: note.trim() }, key)).then((ok) => ok && setNote(""))}
                >
                  Put on hold
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}

function Rules({ rules, busy, onSave }: { rules: QueueRules; busy: boolean; onSave: (rules: QueueRules) => void }) {
  const [online, setOnline] = useState(rules.online);
  const [perDay, setPerDay] = useState(String(rules.perDay));
  const [minutes, setMinutes] = useState(String(rules.minutes));
  const problem = rulesProblem(Number(perDay), Number(minutes));
  return (
    <section className={styles.deskPanel} aria-label="Token settings">
      <h2>Token settings</h2>
      <label className={order.small}>
        <input type="checkbox" checked={online} onChange={(e) => setOnline(e.target.checked)} /> Customers can take a token on Ruxstar
      </label>
      <Input label="Online tokens a day, for each person" inputMode="numeric" value={perDay} maxLength={3} onChange={(e) => setPerDay(e.target.value.replace(/\D/g, ""))} />
      <Input label="Minutes for each customer, about" inputMode="numeric" value={minutes} maxLength={3} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, ""))} />
      {problem && <p className={order.error}>{problem}</p>}
      <div className={order.actions}>
        <Button variant="secondary" loading={busy} disabled={problem !== null} onClick={() => onSave({ online, perDay: Number(perDay), minutes: Number(minutes) })}>
          Save
        </Button>
      </div>
      <p className={order.faint}>Tokens are free on Ruxstar. Customers pay you directly.</p>
    </section>
  );
}

/** Today's token queues at the desk: call next, skip, walk-ins, breaks and the token settings. Same as the app. */
export function DeskQueueScreen({ module, id }: { module: ApptModule; id: string }) {
  const { can } = useApptDesk(module, id);
  const words = WORDS[module];
  const { data, error, reload } = useLoad(() => deskQueue(module, id), `queue:${module}:${id}`);
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const key = useActionKey();
  useLive(reload);

  const run: Run = async (sig, action) => {
    setBusy(sig);
    setFailure(null);
    try {
      await action(key.keyFor(sig));
      key.settle();
      return true;
    } catch (err) {
      key.settle(err);
      setFailure(formError(err).message);
      return false;
    } finally {
      setBusy(null);
      reload();
    }
  };

  return (
    <div className={styles.deskPage}>
      <Back href={`/desk/${module}/${id}`}>Board</Back>
      <h1 className={order.title}>Today’s token queue</h1>
      {!data ? (
        error ? (
          <div className={social.failed} role="alert">
            <p>{formError(error).message}</p>
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          </div>
        ) : (
          <Skeleton height={240} radius={16} />
        )
      ) : (
        <>
          <div className={order.actions}>
            <ButtonLink href={`/queue/${module}/${id}`} target="_blank" variant="secondary">
              Open the waiting room screen
            </ButtonLink>
          </div>
          <p className={order.faint}>The waiting room screen shows token numbers only, never names.</p>
          {failure && (
            <p className={order.error} role="alert">
              {failure}
            </p>
          )}
          {data.queues.length === 0 && (
            <Empty title={`No ${words.staffs} yet`}>
              <p>{`Add a ${words.staff} to start a queue.`}</p>
            </Empty>
          )}
          {data.queues.map((q) => (
            <Queue key={q.staff.id} module={module} queue={q} can={can("arrivals")} busy={busy} run={run} />
          ))}
          {can("block") && (
            <Rules
              key={JSON.stringify(data.rules)}
              rules={data.rules}
              busy={busy?.startsWith("rules:") ?? false}
              onSave={(rules) => void run(`rules:${JSON.stringify(rules)}`, (k) => setQueueRules(module, id, rules, k))}
            />
          )}
        </>
      )}
    </div>
  );
}
