"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BetaTag, Button, Icon } from "@/components/ui";
import { StepBar } from "@/components/coaching/parts";
import { useOnSignedOut } from "@/components/social/session";
import { PaymentTerms } from "@/components/shop/PaymentTerms";
import { BusinessFields } from "@/components/vendor/BusinessFields";
import { Back, Failed, Loading } from "@/components/vendor/parts";
import { useLoad } from "@/components/vendor/use-load";
import { formError } from "@/lib/api/account";
import { ApiError, keepIdempotencyKey, newIdempotencyKey } from "@/lib/api/client";
import { forgetSignupDraft, getSignupDraft, saveSignupDraft } from "@/lib/api/signup";
import { getPodTerms, vendorSummary, vendorTerms } from "@/lib/api/terms";
import {
  checkProfile,
  createBusiness,
  EMPTY_PROFILE,
  myBusinesses,
  profileOf,
  locationOf,
  MODULE_ICON,
  profileFieldOf,
  TYPE_ICON,
  vendorCatalog,
  type Business,
  type BusinessCatalog,
  type BusinessCategory,
  type ProfileErrors,
  type ProfileValues,
} from "@/lib/api/vendor";
import { addressNote, draftSaver, needLine, resumeDraft, SIGNUP_STEPS, type SignupDraft } from "@/lib/vendor-setup";
import styles from "@/components/vendor/vendor.module.css";

const closedNote = (c: BusinessCategory) => (c.live ? "Not taking new businesses right now" : "Coming soon");

/**
 * As in the app: pick a category, then the kind of business, then its details. What you type is saved in your account, so you
 * can finish later on any device. It starts as a draft you set up and publish.
 */
function Signup({ data, saved, others, onStale }: { data: BusinessCatalog; saved: SignupDraft | null; others: Business[]; onStale: () => void }) {
  const router = useRouter();
  const onSignedOut = useOnSignedOut();
  const [form, setForm] = useState<SignupDraft>(() => resumeDraft(saved, data.categories));
  // The latest of it for callbacks that finish later, such as finding your location.
  const latest = useRef(form);
  const [saver] = useState(() => draftSaver(saveSignupDraft));
  const [resumed, setResumed] = useState(!!saved);
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [copies, setCopies] = useState(0);
  const { module, type, values } = form;
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // One key per attempt to create, so a retry after a dropped connection can't make two.
  const attempt = useRef(newIdempotencyKey());
  const terms = useLoad(getPodTerms);
  const [agreed, setAgreed] = useState(false);

  useEffect(() => () => void saver.flush().catch(() => undefined), [saver]);

  const edit = (patch: Partial<SignupDraft>) => {
    latest.current = { ...latest.current, ...patch };
    setForm(latest.current);
    saver.queue(latest.current);
  };

  const category = data.categories.find((c) => c.module === module) ?? null;
  const typeInfo = category?.types.find((t) => t.id === type) ?? null;

  const chooseCategory = (c: BusinessCategory) => {
    // Freelancers aren't made here: their profile starts under Freelancing.
    if (c.module === "gigs") return router.push("/freelance");
    // A category with one kind of business skips the type step. The details typed so far fit every category, so they stay.
    edit({ module: c.module, type: c.types.length === 1 ? c.types[0]!.id : null });
  };

  const change = (patch: Partial<ProfileValues>) => {
    edit({ values: { ...latest.current.values, ...patch } });
    setErrors((e) => ({ ...e, ...Object.fromEntries(Object.keys(patch).map((k) => [k, undefined])) }));
  };

  const finishLater = async () => {
    setLeaving(true);
    setFailure(null);
    try {
      saver.queue(latest.current);
      await saver.flush();
      router.push("/vendor/businesses");
    } catch (err) {
      setLeaving(false);
      if (!onSignedOut(err)) setFailure(`Your details aren't saved yet. ${formError(err).message}`);
    }
  };

  const startAgain = async () => {
    setLeaving(true);
    setFailure(null);
    try {
      await saver.stop();
      await forgetSignupDraft();
      latest.current = { module: null, type: null, values: EMPTY_PROFILE };
      setForm(latest.current);
      setErrors({});
      setAgreed(false);
      setResumed(false);
    } catch (err) {
      if (!onSignedOut(err)) setFailure(formError(err).message);
    } finally {
      saver.resume();
      setAsking(false);
      setLeaving(false);
    }
  };

  const back = () => edit(category && category.types.length > 1 && type ? { type: null } : { module: null, type: null });

  const create = async () => {
    if (!module || !type) return;
    const found = checkProfile(values);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      await saver.stop();
      const business = await createBusiness(
        { module, type, name: values.name.trim(), phone: values.phone, location: locationOf(values), description: values.description.trim() || null },
        attempt.current,
      );
      router.replace(`/vendor/businesses/${business.id}`);
    } catch (err) {
      setSaving(false);
      saver.resume();
      saver.queue(latest.current);
      if (onSignedOut(err)) return;
      if (!keepIdempotencyKey(err)) attempt.current = newIdempotencyKey();
      const detail = err instanceof ApiError ? err.details.find((d) => profileFieldOf(d.path)) : undefined;
      const field = profileFieldOf(detail?.path);
      if (detail && field) setErrors({ [field]: detail.message });
      else setFailure(formError(err).message);
      if (err instanceof ApiError && (err.code === "MODULE_OFF" || err.code === "SIGNUPS_CLOSED")) {
        edit({ module: null, type: null });
        onStale();
      }
    }
  };

  const step = !category ? "category" : !typeInfo ? "type" : "profile";
  const needsTerms = module === "pod";
  const need = needLine(values, needsTerms && !agreed ? ["agree to the payment terms"] : []);
  const copyFrom = !values.phone && !values.state ? others.find((b) => b.phone && b.location) : undefined;
  const steps = (
    <div className={styles.actions}>
      <Button variant="secondary" disabled={saving || leaving} onClick={back}>
        Back
      </Button>
      <Button variant="ghost" loading={leaving} disabled={saving} onClick={() => void finishLater()}>
        Finish later
      </Button>
    </div>
  );

  return (
    <div className={styles.page}>
      <Back href="/vendor/businesses">Businesses</Back>
      <h1 className={styles.title}>{step === "category" ? "Add a business" : step === "type" ? category!.label : "Basic details"}</h1>
      <StepBar steps={SIGNUP_STEPS} at={step === "profile" ? 1 : 0} />

      {resumed && (
        <div className={styles.note}>
          <Icon name="info" size={20} />
          <div className={styles.form}>
            <span>{asking ? "Remove what you typed and start again?" : "We kept what you typed last time."}</span>
            <div className={styles.actions}>
              {asking ? (
                <>
                  <Button variant="danger" loading={leaving} onClick={() => void startAgain()}>
                    Start again
                  </Button>
                  <Button variant="ghost" disabled={leaving} onClick={() => setAsking(false)}>
                    Keep it
                  </Button>
                </>
              ) : (
                <button type="button" className={styles.link} onClick={() => setAsking(true)}>
                  Start again
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {step === "category" && (
        <>
          <p className={styles.intro}>Choose what your business does. Each business runs in one category.</p>
          <p className={styles.muted}>
            Do you do two things, like printing and a clothing shop? Add a business for each. You can reuse your phone number and address, and your
            verification and payout account cover all of them.
          </p>
          <div className={styles.options}>
            {data.categories.map((c) => (
              <button key={c.module} type="button" className={styles.option} disabled={!c.signupsOpen} onClick={() => chooseCategory(c)}>
                <Icon name={MODULE_ICON[c.module]} size={26} />
                <span className={styles.rowText}>
                  <span className={styles.rowTitle}>
                    {c.label}
                    {c.live && c.beta && <BetaTag />}
                  </span>
                  <span className={styles.muted}>{c.signupsOpen ? c.description : closedNote(c)}</span>
                </span>
                {c.signupsOpen && <Icon name="chevron-right" size={18} />}
              </button>
            ))}
          </div>
        </>
      )}

      {category && step === "type" && (
        <>
          <p className={styles.intro}>What kind of business is it?</p>
          <div className={styles.options}>
            {category.types.map((t) => (
              <button key={t.id} type="button" className={styles.option} onClick={() => edit({ type: t.id })}>
                <Icon name={TYPE_ICON[t.id]} size={26} />
                <span className={styles.rowText}>
                  <span className={styles.rowTitle}>{t.label}</span>
                  <span className={styles.muted}>{t.description}</span>
                  <span className={styles.faint}>{t.examples}</span>
                </span>
                <Icon name="chevron-right" size={18} />
              </button>
            ))}
          </div>
          {steps}
        </>
      )}

      {category && typeInfo && step === "profile" && (
        <form
          className={styles.form}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <div className={styles.chosen}>
            <span className={styles.identity}>
              {(category.label !== typeInfo.label || category.beta) && (
                <span className={styles.faint}>
                  {category.label !== typeInfo.label && category.label}
                  {category.beta && <BetaTag />}
                </span>
              )}
              <strong>{typeInfo.label}</strong>
            </span>
            <button
              type="button"
              className={styles.link}
              onClick={back}
            >
              Change
            </button>
          </div>
          {copyFrom && (
            <div>
              <Button
                variant="secondary"
                onClick={() => {
                  const { name: _name, description: _about, ...reused } = profileOf(copyFrom);
                  change(reused);
                  setCopies((n) => n + 1);
                }}
              >
                {`Use the phone and address of ${copyFrom.name}`}
              </Button>
            </div>
          )}
          <BusinessFields
            key={copies}
            values={values}
            errors={errors}
            onChange={change}
            states={data.states}
            namePlaceholder={typeInfo.namePlaceholder}
            detailHint={typeInfo.detailHint}
            locationNote={addressNote(category.module)}
            onProblem={(found) => setErrors((e) => ({ ...e, ...found }))}
          />
          <p className={styles.faint}>
            {module === "events"
              ? "You add a photo next and publish the business, then make events and sell tickets."
              : module === "coaching"
                ? "You add a photo next and publish the business, then make courses with batches and a weekly timetable."
                : `You add photos${module === "pod" ? ", products and prices" : ""} next, then publish it.`}
          </p>
          {needsTerms && (
            <section className={styles.form}>
              <h2 className={styles.section}>Payment terms</h2>
              {terms.data ? (
                <>
                  <dl className={styles.summary}>
                    {vendorSummary(terms.data).map((row) => (
                      <div key={row.label}>
                        <dt>{row.label}</dt>
                        <dd>{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                  <details className={styles.fullTerms}>
                    <summary className={styles.link}>Read the full terms</summary>
                    <PaymentTerms terms={vendorTerms(terms.data)} />
                  </details>
                  <label className={styles.agree}>
                    <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                    <span>I agree to these payment terms</span>
                  </label>
                </>
              ) : terms.error ? (
                <div className={styles.actions}>
                  <p className={styles.error}>Could not load the payment terms. Check your connection.</p>
                  <Button variant="secondary" onClick={terms.reload}>
                    Try again
                  </Button>
                </div>
              ) : (
                <p className={styles.faint}>Loading the payment terms…</p>
              )}
            </section>
          )}
          {failure && (
            <p className={styles.error} role="alert">
              {failure}
            </p>
          )}
          <p className={styles.muted}>{need ?? "This saves it as a draft. Customers can't see it until you publish it."}</p>
          <div>
            <Button type="submit" size="lg" loading={saving} disabled={leaving || (needsTerms && (!terms.data || !agreed))}>
              Save and continue
            </Button>
          </div>
          {steps}
        </form>
      )}
      {failure && step !== "profile" && (
        <p className={styles.error} role="alert">
          {failure}
        </p>
      )}
    </div>
  );
}

/** Opens where you left it, once the categories and anything saved are here. */
export function CreateBusinessScreen() {
  const { data, error, reload } = useLoad(async () => {
    const [catalog, saved, others] = await Promise.all([vendorCatalog(true), getSignupDraft(), myBusinesses()]);
    return { catalog, saved, others };
  });
  if (error && !data) return <Failed error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  return <Signup data={data.catalog} saved={data.saved} others={data.others} onStale={reload} />;
}
