"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Needs, useAccess } from "@/components/admin/AdminFrame";
import { Failed, Rows, styles } from "@/components/admin/parts";
import { useSecondPerson } from "@/components/admin/SecondPerson";
import { useUserSearch } from "@/components/admin/people";
import { Avatar } from "@/components/profile/Avatar";
import { useOnSignedOut } from "@/components/social/session";
import { Button, Card, Icon, Input, Switch, Tag, useToast } from "@/components/ui";
import { formError } from "@/lib/api/account";
import { listStaff, removeStaff, saveStaff, type Permission, type StaffGrant, type StaffMember, type UserRow } from "@/lib/api/admin";
import { titleCase } from "@/lib/api/vendor";
import { ago } from "@/lib/time";
import { MODULE_LABEL } from "../modules/labels";

const AREA: Record<string, string> = {
  kyc: "Verification",
  reports: "Reported posts",
  users: "People",
  modules: "Modules",
  businesses: "Businesses",
  orders: "Print orders",
  support: "Help tickets",
  audit: "Audit log",
  approvals: "Approvals",
  payouts: "Payouts",
  coupons: "Coupons",
  institutions: "Institutions",
};
const MODULES = Object.entries(MODULE_LABEL).filter(([key]) => key !== "delivery" && key !== "ledger") as [NonNullable<StaffGrant["onlyModules"]>[number], string][];
const cityList = (text: string) => [...new Set(text.split(",").map((c) => c.trim()).filter(Boolean))];

/** A title, who they report to, the permissions it carries by section, and the modules and cities it covers. Heads can give only what they have. */
function Grant({
  userId,
  before,
  staff,
  confirm,
  onCancel,
  onSave,
}: {
  userId: string;
  before: StaffMember | undefined;
  staff: StaffMember[];
  confirm: string;
  onCancel: () => void;
  onSave: (grant: StaffGrant) => Promise<void>;
}) {
  const access = useAccess();
  const catalog = access.catalog.filter((p) => access.admin || access.permissions.includes(p.key));
  const modules = MODULES.filter(([key]) => !access.onlyModules.length || access.onlyModules.includes(key));
  const managerField = useId();
  const [title, setTitle] = useState(before?.title ?? "");
  const [picked, setPicked] = useState<Set<Permission>>(new Set(before?.permissions));
  const [managerId, setManagerId] = useState(before?.manager?.id ?? "");
  const [leads, setLeads] = useState(before?.leads ?? false);
  const [limited, setLimited] = useState(!!before?.onlyModules.length);
  const [onlyModules, setOnlyModules] = useState(new Set(before?.onlyModules));
  const [cities, setCities] = useState((before?.onlyCities ?? []).map(titleCase).join(", "));
  const managers = staff.filter((m) => m.status === "active" && m.user.id !== userId).map((m) => ({ id: m.user.id, name: m.user.name || m.user.username }));
  if (before?.manager && !managers.some((m) => m.id === before.manager!.id)) managers.push(before.manager);
  const [busy, setBusy] = useState(false);
  const areas = [...new Set(catalog.map((p) => p.key.split(".")[0]!))];

  const toggle = (key: Permission, on: boolean) =>
    setPicked((set) => {
      const next = new Set(set);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  const citiesError = cityList(cities).some((c) => c.length < 2) ? "Enter city names, separated by commas" : undefined;
  const noModule = limited && onlyModules.size === 0;
  const valid = title.trim().length >= 2 && picked.size > 0 && !citiesError && !noModule;

  return (
    <div className={styles.detail}>
      <Input label="Title" hint="What they do, for example Support lead" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} />
      {access.admin && (
        <>
          <div className={styles.group}>
            <label className={styles.label} htmlFor={managerField}>
              Reports to
            </label>
            <select id={managerField} className={styles.filterControl} value={managerId} onChange={(e) => setManagerId(e.target.value)}>
              <option value="">Ruxstar admins</option>
              {managers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <Switch checked={leads} onChange={setLeads} description="Can add people to their own team and change them, with only the access they have themselves.">
            Department head
          </Switch>
        </>
      )}
      {areas.map((area) => (
        <div key={area} className={styles.group}>
          <span className={styles.label}>{AREA[area] ?? area}</span>
          {catalog
            .filter((p) => p.key.startsWith(`${area}.`))
            .map((p) => (
              <Switch key={p.key} checked={picked.has(p.key)} onChange={(on) => toggle(p.key, on)}>
                {p.label}
              </Switch>
            ))}
        </div>
      ))}
      <div className={styles.group}>
        <span className={styles.label}>Limits</span>
        <Switch checked={limited} onChange={setLimited} description="Off gives every module. On closes payouts, refunds, invoices, coupons and the audit log.">
          Only some modules
        </Switch>
        {limited &&
          modules.map(([key, label]) => (
            <Switch
              key={key}
              checked={onlyModules.has(key)}
              onChange={(on) =>
                setOnlyModules((set) => {
                  const next = new Set(set);
                  if (on) next.add(key);
                  else next.delete(key);
                  return next;
                })
              }
            >
              {label}
            </Switch>
          ))}
      </div>
      <Input
        label="Only these cities"
        value={cities}
        onChange={(e) => setCities(e.target.value)}
        placeholder="All of India"
        hint="Separate with commas. Leave empty for all of India. People, payouts and settings have no city, so a city limit closes them."
        error={citiesError}
      />
      <div className={styles.actions}>
        {picked.size === 0 ? <span className={styles.muted}>Pick at least one permission.</span> : noModule && <span className={styles.muted}>Pick at least one module.</span>}
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button
          disabled={!valid}
          loading={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onSave({
                title: title.trim(),
                permissions: access.catalog.map((p) => p.key).filter((k) => picked.has(k)),
                ...(access.admin ? { managerId: managerId || null, leads } : {}),
                onlyModules: limited ? modules.map(([key]) => key).filter((k) => onlyModules.has(k)) : [],
                onlyCities: cityList(cities),
              });
            } finally {
              setBusy(false);
            }
          }}
        >
          {confirm}
        </Button>
      </div>
    </div>
  );
}

/** Find the person to add. Admins and current staff are shown but can't be picked. */
function AddMember({ staff, onAdded, onCancel }: { staff: StaffMember[]; onAdded: (m: StaffMember) => void; onCancel: () => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [text, setText] = useState("");
  const { results, searching, error } = useUserSearch(text, "active");
  const [chosen, setChosen] = useState<UserRow | null>(null);
  const key = useRef(crypto.randomUUID());
  const second = useSecondPerson(onCancel);
  const current = new Set(staff.filter((m) => m.status === "active").map((m) => m.user.id));
  const taken = (u: UserRow) => (u.roles.admin ? "Admin" : current.has(u.id) || u.roles.ruxstarStaff ? "Already staff" : null);
  const note = error
    ? formError(error).message
    : searching && !results
      ? "Searching…"
      : results?.length === 0
        ? "Nobody matches that."
        : results
          ? `${results.length === 1 ? "1 person" : `${results.length} people`} found.`
          : "";

  if (chosen) {
    const before = staff.find((m) => m.user.id === chosen.id);
    return (
      <Card as="section" padding="lg">
        <div className={styles.identity}>
          <Avatar name={chosen.name || chosen.username} url={chosen.avatarUrl} size={44} />
          <span className={styles.whoRow}>
            <span className={styles.name}>{chosen.name || "No name"}</span>
            <span className={styles.muted}>@{chosen.username}</span>
          </span>
        </div>
        <Grant
          userId={chosen.id}
          before={before}
          staff={staff}
          confirm="Add to staff"
          onCancel={() => setChosen(null)}
          onSave={async (grant) => {
            try {
              onAdded(await saveStaff(chosen.id, grant, key.current));
            } catch (err) {
              key.current = crypto.randomUUID();
              if (second.needed(err, { kind: "staff", target: chosen.id, change: grant })) return;
              if (!onSignedOut(err)) toast(formError(err).message, "danger");
            }
          }}
        />
        {second.panel}
      </Card>
    );
  }

  return (
    <Card as="section" padding="lg" className={styles.page}>
      <div className={styles.groupHead}>
        <h2 className={styles.subtitle}>Add a team member</h2>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
      <Input
        label="Search people"
        hint="Phone number, @username or name. They need a Ruxstar account first."
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        autoFocus
        autoComplete="off"
      />
      <p className={styles.muted} role="status" aria-live="polite">
        {note}
      </p>
      {results && results.length > 0 && (
        <ul className={styles.list} aria-label="Search results" aria-busy={searching || undefined}>
          {results.map((u) => {
            const tag = taken(u);
            const who = (
              <>
                <Avatar name={u.name || u.username} url={u.avatarUrl} size={40} />
                <span className={styles.whoRow}>
                  <span className={styles.name}>{u.name || "No name"}</span>
                  <span className={`${styles.muted} ${styles.line}`}>
                    @{u.username} · {u.phone}
                  </span>
                </span>
              </>
            );
            return (
              <li key={u.id} className={styles.item}>
                {tag ? (
                  <div className={styles.row} data-disabled>
                    {who}
                    <Tag>{tag}</Tag>
                  </div>
                ) : (
                  <button type="button" className={styles.row} onClick={() => setChosen(u)}>
                    {who}
                    <Icon name="plus" size={20} className={styles.chevron} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function Member({ m, staff, onChanged }: { m: StaffMember; staff: StaffMember[]; onChanged: (m: StaffMember, message: string) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const [open, setOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const keys = useRef({ save: crypto.randomUUID(), remove: crypto.randomUUID() });
  const active = m.status === "active";
  const second = useSecondPerson(() => setOpen(false));
  const covers = [
    m.onlyModules.length ? MODULES.filter(([key]) => m.onlyModules.includes(key)).map(([, label]) => label).join(", ") : null,
    m.onlyCities.length ? m.onlyCities.map(titleCase).join(", ") : null,
  ].filter(Boolean);

  return (
    <li className={styles.item} data-open={open || undefined}>
      <button type="button" className={styles.row} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Avatar name={m.user.name || m.user.username} url={m.user.avatarUrl} size={44} />
        <span className={styles.whoRow}>
          <span className={styles.name}>{m.user.name || "No name"}</span>
          <span className={`${styles.muted} ${styles.line}`}>
            {m.title} · {m.permissions.length === 1 ? "1 permission" : `${m.permissions.length} permissions`}
            {active && m.manager ? ` · reports to ${m.manager.name}` : ""}
            {covers.length > 0 && ` · only ${covers.join(" in ")}`}
          </span>
        </span>
        {active && m.leads && <Tag>Head</Tag>}
        {!active && <Tag>Removed</Tag>}
        <span className={styles.time}>{active ? `Since ${ago(m.grantedAt)}` : `Removed ${ago(m.updatedAt)}`}</span>
        <Icon name="chevron-down" size={20} className={styles.chevron} />
      </button>
      {open && (
        <>
          <Grant
            userId={m.user.id}
            before={m}
            staff={staff}
            confirm={active ? "Save changes" : "Bring back"}
            onCancel={() => setOpen(false)}
            onSave={async (grant) => {
              try {
                const done = await saveStaff(m.user.id, grant, keys.current.save);
                keys.current.save = crypto.randomUUID();
                setOpen(false);
                onChanged(done, active ? "Saved." : m.user.name ? `${m.user.name} is back on staff.` : "Back on staff.");
              } catch (err) {
                keys.current.save = crypto.randomUUID();
                if (second.needed(err, { kind: "staff", target: m.user.id, change: grant })) return;
                if (!onSignedOut(err)) toast(formError(err).message, "danger");
              }
            }}
          />
          {second.panel && <div className={styles.detail}>{second.panel}</div>}
          {active && (
            <div className={styles.detail}>
              <div className={styles.actions}>
                <span className={styles.muted}>They lose console access at once. Their account stays as it is.</span>
                <Button
                  variant="danger"
                  loading={removing}
                  onClick={async () => {
                    setRemoving(true);
                    try {
                      const done = await removeStaff(m.user.id, keys.current.remove);
                      keys.current.remove = crypto.randomUUID();
                      setOpen(false);
                      onChanged(done, `${m.user.name || "They"} removed from staff.`);
                    } catch (err) {
                      if (!onSignedOut(err)) toast(formError(err).message, "danger");
                    } finally {
                      setRemoving(false);
                    }
                  }}
                >
                  Remove from staff
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </li>
  );
}

export function StaffScreen() {
  return (
    <Needs need="leads">
      <StaffList />
    </Needs>
  );
}

function StaffList() {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const access = useAccess();
  const { admin } = access;
  // Finding someone to add needs the people list, which has no city.
  const canAdd = admin || (access.permissions.includes("users.view") && !access.onlyCities.length);
  const [staff, setStaff] = useState<StaffMember[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const [adding, setAdding] = useState(false);
  const filterId = useId();
  const [find, setFind] = useState("");
  const needle = find.trim().toLowerCase().replace(/^@/, "");
  const shown = needle
    ? (staff ?? []).filter((m) => [m.user.name, m.user.username, m.title].some((s) => s?.toLowerCase().includes(needle)))
    : (staff ?? []);

  useEffect(() => {
    let live = true;
    listStaff().then(
      (list) => live && setStaff(list),
      (err) => live && !onSignedOut(err) && setError(err),
    );
    return () => {
      live = false;
    };
  }, [attempt, onSignedOut]);

  const put = (m: StaffMember) =>
    setStaff((list) => {
      const rest = (list ?? []).filter((x) => x.user.id !== m.user.id);
      return m.status === "active" ? [m, ...rest] : [...rest, m];
    });

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <div>
          <h1 className={styles.title}>Ruxstar staff</h1>
          <p className={styles.muted}>{admin ? "Give team members only the sections they need. Admins have everything and are not listed." : `The people in your team. You can give them only the access you have yourself.${canAdd ? "" : " Ask an admin to add someone new."}`}</p>
        </div>
        {!adding && staff && canAdd && (
          <Button onClick={() => setAdding(true)} icon={<Icon name="plus" size={18} />}>
            Add
          </Button>
        )}
      </div>

      {adding && staff && (
        <AddMember
          staff={staff}
          onCancel={() => setAdding(false)}
          onAdded={(m) => {
            put(m);
            setAdding(false);
            toast(`${m.user.name || "They"} added to staff.`, "success");
          }}
        />
      )}

      {error ? (
        <Failed
          error={error}
          onRetry={() => {
            setError(null);
            setAttempt((n) => n + 1);
          }}
        />
      ) : !staff ? (
        <Rows />
      ) : staff.length === 0 ? (
        <p className={styles.empty}>No staff yet. Add someone to share the work.</p>
      ) : (
        <>
          <div className={styles.filters}>
            <div className={styles.filter}>
              <label className={styles.filterLabel} htmlFor={filterId}>
                Filter staff
              </label>
              <input
                id={filterId}
                type="search"
                className={`${styles.filterControl} ${styles.filterSearch}`}
                placeholder="Name, @username or title"
                value={find}
                onChange={(e) => setFind(e.target.value)}
                autoComplete="off"
              />
            </div>
            {needle && (
              <span className={styles.muted} role="status">
                {shown.length === 1 ? "1 match" : `${shown.length} matches`}
              </span>
            )}
          </div>
          {shown.length === 0 ? (
            <p className={styles.empty}>Nobody on staff matches that.</p>
          ) : (
            <ul className={styles.list}>
              {shown.map((m) => (
                <Member
                  key={m.user.id}
                  m={m}
                  staff={staff}
                  onChanged={(done, message) => {
                    put(done);
                    toast(message, "success");
                  }}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
