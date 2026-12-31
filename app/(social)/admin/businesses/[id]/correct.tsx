"use client";

import { useRef, useState } from "react";
import { useCan } from "@/components/admin/AdminFrame";
import { ReasonForm, styles } from "@/components/admin/parts";
import { useSecondPerson } from "@/components/admin/SecondPerson";
import { useOnSignedOut } from "@/components/social/session";
import { Button, Input, Switch, useToast } from "@/components/ui";
import { BusinessFields } from "@/components/vendor/BusinessFields";
import { formError } from "@/lib/api/account";
import { correctBusiness, type Business, type BusinessCase, type BusinessCatalog, type BusinessChange } from "@/lib/api/admin";
import { newIdempotencyKey } from "@/lib/api/client";
import { checkProfile, locationOf, profileOf, type ProfileErrors, type ProfileValues } from "@/lib/api/vendor";
import { cityList, cityNames } from "@/lib/coupons";

/** Corrects a business's phone, address or service area. An admin's saves with a reason the vendor reads; staff ask a second person. Same as the app. */
export function CorrectDetails({ business, catalog, onSaved }: { business: Business; catalog: BusinessCatalog; onSaved: (next: BusinessCase) => void }) {
  const toast = useToast();
  const onSignedOut = useOnSignedOut();
  const canManage = useCan("businesses.manage");
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<ProfileValues>(() => profileOf(business));
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [serveAll, setServeAll] = useState(business.pod?.serveAll ?? false);
  const [cities, setCities] = useState(cityNames(business.pod?.cities ?? []));
  const [change, setChange] = useState<BusinessChange | null>(null);
  const [busy, setBusy] = useState(false);
  const key = useRef(newIdempotencyKey());
  const second = useSecondPerson(() => setOpen(false));
  if (!canManage || business.suspension) return null;

  function start() {
    setValues(profileOf(business));
    setErrors({});
    setServeAll(business.pod?.serveAll ?? false);
    setCities(cityNames(business.pod?.cities ?? []));
    setChange(null);
    setOpen(true);
  }

  function next() {
    const { phone, state, city, pincode } = checkProfile(values);
    const found = Object.fromEntries(Object.entries({ phone, state, city, pincode }).filter(([, message]) => message)) as ProfileErrors;
    setErrors(found);
    if (Object.keys(found).length) return;
    const was = profileOf(business);
    // The map point is left out: the API keeps it, or finds the new address's own.
    const { point: _point, ...location } = locationOf(values);
    const moved = JSON.stringify({ ...location }) !== JSON.stringify((({ point: _old, ...rest }) => rest)(locationOf(was)));
    const list = cityList(cities);
    const made: BusinessChange = {
      ...(values.phone !== was.phone ? { phone: values.phone } : {}),
      ...(moved ? { location } : {}),
      ...(business.pod && serveAll !== business.pod.serveAll ? { serveAll } : {}),
      ...(business.pod && list.join() !== business.pod.cities.join() ? { cities: list } : {}),
    };
    if (!Object.keys(made).length) return toast("Nothing has changed.", "danger");
    setChange(made);
  }

  async function save(reason: string) {
    if (!change) return;
    setBusy(true);
    try {
      onSaved(await correctBusiness(business.id, change, reason, key.current));
      setOpen(false);
    } catch (err) {
      if (second.needed(err, { kind: "business", target: business.id, change }, reason)) setChange(null);
      else if (!onSignedOut(err)) toast(formError(err).message, "danger");
    } finally {
      key.current = newIdempotencyKey();
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <div className={styles.actions}>
        <Button variant="secondary" onClick={start}>
          Correct details
        </Button>
      </div>
    );
  }
  return (
    <section className={styles.page} aria-label="Correct details">
      <h2 className={styles.label}>Correct details</h2>
      <p className={styles.muted}>Phone, address and service area only. Prices stay with the vendor. Orders already placed keep the old details.</p>
      {second.panel ? (
        second.panel
      ) : change ? (
        <ReasonForm
          prompt="Why is it changing? The vendor will read this."
          placeholder="For example: you called us to say the shop has moved."
          confirm="Save"
          busy={busy}
          onCancel={() => setChange(null)}
          onSubmit={(reason) => void save(reason)}
        />
      ) : (
        <>
          <BusinessFields
            contactOnly
            values={values}
            errors={errors}
            onChange={(patch) => {
              setValues((v) => ({ ...v, ...patch }));
              setErrors((e) => ({ ...e, ...Object.fromEntries(Object.keys(patch).map((k) => [k, undefined])) }));
            }}
            states={catalog.states}
            onProblem={(found) => setErrors((e) => ({ ...e, ...found }))}
          />
          {business.pod && (
            <>
              <Switch checked={serveAll} onChange={setServeAll}>
                Serves every city
              </Switch>
              {!serveAll && <Input label="Cities it serves" value={cities} onChange={(e) => setCities(e.target.value)} hint="Put commas between them." />}
            </>
          )}
          <div className={styles.actions}>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={next}>Continue</Button>
          </div>
        </>
      )}
    </section>
  );
}
