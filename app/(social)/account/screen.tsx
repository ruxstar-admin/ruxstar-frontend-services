"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { prettyPhone } from "@/components/auth/fields";
import { useSetMe } from "@/components/social/session";
import { Button, ButtonLink, Skeleton, Switch, Tag, useToast, type TagTone } from "@/components/ui";
import {
  endSession,
  formError,
  getMe,
  isSignedOut,
  listSessions,
  signOut,
  updateMe,
  type DeviceSession,
  type User,
} from "@/lib/api/account";
import { contactSupport } from "@/lib/support";
import { loadGigsRules, loadMyFreelancer } from "@/components/gigs/use-gigs";
import { AlertsPanel } from "./alerts";
import { CertificatesPanel } from "./certificates";
import { DeletePanel } from "./delete";
import { PasswordPanel } from "./password";
import { ProfilePanel } from "./profile";
import styles from "./account.module.css";

const KYC_LABEL: Record<string, string> = { pending: "In review", approved: "Verified", rejected: "Needs a change" };
const KYC_TONE: Record<string, TagTone> = { pending: "warning", approved: "success", rejected: "danger" };

const seen = new Intl.RelativeTimeFormat("en-IN", { numeric: "auto" });
const since = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" });

function lastSeen(iso: string, current: boolean) {
  if (current) return "Active now";
  const minutes = Math.round((new Date(iso).getTime() - Date.now()) / 60_000);
  if (minutes > -60) return `Active ${seen.format(minutes, "minute")}`;
  if (minutes > -60 * 24) return `Active ${seen.format(Math.round(minutes / 60), "hour")}`;
  return `Active ${seen.format(Math.round(minutes / 1440), "day")}`;
}

function Setting({ id, title, description, children }: { id: string; title: string; description: string; children: ReactNode }) {
  return (
    <section className={styles.setting} aria-labelledby={id}>
      <div className={styles.label}>
        <h2 id={id} className={styles.settingTitle}>
          {title}
        </h2>
        <p className={styles.muted}>{description}</p>
      </div>
      {children}
    </section>
  );
}

export function AccountScreen() {
  const router = useRouter();
  const toast = useToast();
  const setMe = useSetMe();
  const [user, setUser] = useState<User | null>(null);
  const [devices, setDevices] = useState<DeviceSession[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [ending, setEnding] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [savingActivity, setSavingActivity] = useState(false);
  const [freelancing, setFreelancing] = useState<"started" | "open" | null>(null);

  const toSignIn = useCallback(() => router.replace("/signin?next=/account"), [router]);

  // Shown once you've started, or while Ruxstar has freelancing on; as in the app's settings.
  useEffect(() => {
    let live = true;
    Promise.all([loadMyFreelancer(), loadGigsRules()]).then(
      ([me, rules]) => live && setFreelancing(me ? "started" : rules.live ? "open" : null),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    let live = true;
    Promise.all([getMe(), listSessions()])
      .then(([me, sessions]) => {
        if (!live) return;
        setUser(me);
        setDevices(sessions);
      })
      .catch((err) => {
        if (isSignedOut(err)) toSignIn();
        else if (live) setLoadError(formError(err).message);
      });
    return () => {
      live = false;
    };
  }, [toSignIn, attempt]);

  function retry() {
    setLoadError(null);
    setAttempt((n) => n + 1);
  }

  async function revoke(device: DeviceSession) {
    if (ending) return;
    setEnding(device.id);
    try {
      await endSession(device.id);
      setDevices((list) => list?.filter((d) => d.id !== device.id) ?? null);
      setConfirming(null);
      toast(`${device.label} is signed out.`, "success");
    } catch (err) {
      if (isSignedOut(err)) return toSignIn();
      toast(formError(err).message, "danger");
    } finally {
      setEnding(null);
    }
  }

  async function changeActivity(show: boolean) {
    if (!user) return;
    const before = user;
    setUser({ ...user, showActivity: show });
    setSavingActivity(true);
    try {
      const saved = await updateMe({ showActivity: show });
      setUser(saved);
      setMe(saved);
    } catch (err) {
      setUser(before);
      if (isSignedOut(err)) return toSignIn();
      toast(formError(err).message, "danger");
    } finally {
      setSavingActivity(false);
    }
  }

  async function leave() {
    setLeaving(true);
    try {
      await signOut();
      router.replace("/signin");
    } catch (err) {
      if (isSignedOut(err)) return router.replace("/signin");
      toast(formError(err).message, "danger");
      setLeaving(false);
    }
  }

  return (
    <div className={styles.main} aria-busy={!user && !loadError}>
      <div className={styles.head}>
        <div className={styles.headText}>
          <h1 className={styles.title}>Account</h1>
          {user ? (
            <p className={styles.muted}>
              {prettyPhone(user.phone.replace(/^\+91/, ""))} · Member since {since.format(new Date(user.createdAt))}
            </p>
          ) : (
            !loadError && <Skeleton width={260} height={20} />
          )}
        </div>
        <Button variant="ghost" onClick={leave} loading={leaving}>
          Sign out
        </Button>
      </div>

      {loadError ? (
        <div className={styles.failed} role="alert">
          <p>{loadError}</p>
          <Button variant="secondary" onClick={retry}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          <Setting id="profile" title="Profile" description="How people and businesses see you on Ruxstar.">
            {user ? (
              <ProfilePanel
                user={user}
                onSaved={(saved) => {
                  setUser(saved);
                  setMe(saved);
                }}
                onSignedOut={toSignIn}
              />
            ) : (
              <div className={styles.panel}>
                <div className={styles.preview}>
                  <Skeleton width={48} height={48} radius={999} />
                  <Skeleton width={180} height={20} />
                </div>
                {[0, 1, 2].map((i) => (
                  <div key={i} className={styles.group}>
                    <Skeleton width={72} height={16} />
                    <Skeleton height={48} radius={10} />
                  </div>
                ))}
              </div>
            )}
          </Setting>

          {user && (
            <Setting id="verification" title="Verification" description="Your Ruxstar Card, the Verified tick, the vendor portal and delivering.">
              <div className={`${styles.panel} ${styles.devices}`}>
                <div className={styles.device}>
                  <div>
                    <p className={styles.deviceName}>
                      Identity <Tag tone={KYC_TONE[user.kyc.base] ?? "neutral"}>{KYC_LABEL[user.kyc.base] ?? "Not verified"}</Tag>
                    </p>
                    <p className={styles.muted}>{user.card ? `Ruxstar Card ${user.card.id}` : "Aadhaar, PAN and a live selfie"}</p>
                  </div>
                  <ButtonLink href="/verify" variant="secondary">
                    {user.kyc.base === "approved" ? "View card" : user.kyc.base === "none" ? "Get verified" : "Open"}
                  </ButtonLink>
                </div>
                <div className={styles.device}>
                  <div>
                    <p className={styles.deviceName}>
                      Vendor portal <Tag tone={user.roles.vendor ? "success" : "neutral"}>{user.roles.vendor ? "Open" : "After verification"}</Tag>
                    </p>
                    <p className={styles.muted}>
                      {user.roles.vendor ? "Your businesses, orders, business posts and payments." : "Verify your identity to open it."}
                    </p>
                  </div>
                  {user.roles.vendor && (
                    <ButtonLink href="/vendor" variant="secondary">
                      Open
                    </ButtonLink>
                  )}
                </div>
                <div className={styles.device}>
                  <div>
                    <p className={styles.deviceName}>
                      Delivery partner {user.roles.delivery && <Tag tone="success">Verified</Tag>}
                    </p>
                    <p className={styles.muted}>
                      {user.roles.delivery ? "Deliver from the Ruxstar Delivery app" : "Deliver orders on your bike or scooter"}
                    </p>
                  </div>
                  <ButtonLink href="/verify/delivery" variant="secondary">
                    {user.roles.delivery ? "Open" : "Get started"}
                  </ButtonLink>
                </div>
                {(user.roles.admin || user.roles.ruxstarStaff) && (
                  <div className={styles.device}>
                    <div>
                      <p className={styles.deviceName}>Ruxstar console</p>
                      <p className={styles.muted}>Verification, reports, people, staff, modules and the audit log.</p>
                    </div>
                    <ButtonLink href="/admin" variant="secondary">
                      Open
                    </ButtonLink>
                  </div>
                )}
              </div>
            </Setting>
          )}

          <Setting id="devices" title="Signed-in devices" description="Sign out anything you do not recognise.">
            <ul className={`${styles.panel} ${styles.devices}`}>
              {devices
                ? devices.map((d) => (
                    <li key={d.id} className={styles.device}>
                      <div>
                        <p className={styles.deviceName}>
                          {d.label} {d.current && <Tag tone="solid">This device</Tag>}
                        </p>
                        <p className={styles.muted}>{lastSeen(d.lastSeenAt, d.current)}</p>
                      </div>
                      {!d.current && confirming !== d.id && (
                        <Button variant="secondary" onClick={() => setConfirming(d.id)} aria-label={`Sign out ${d.label}`}>
                          Sign out
                        </Button>
                      )}
                      {confirming === d.id && (
                        <div className={styles.confirmDevice} role="group" aria-label={`Sign out ${d.label}?`}>
                          <p className={styles.muted}>It will need a password or a one-time code to sign in again.</p>
                          <div className={styles.confirmActions}>
                            <Button variant="ghost" disabled={ending === d.id} onClick={() => setConfirming(null)}>
                              Cancel
                            </Button>
                            <Button variant="danger" loading={ending === d.id} onClick={() => void revoke(d)}>
                              Sign out
                            </Button>
                          </div>
                        </div>
                      )}
                    </li>
                  ))
                : [0, 1].map((i) => (
                    <li key={i} className={styles.device}>
                      <div className={styles.group}>
                        <Skeleton width={160} height={20} />
                        <Skeleton width={96} height={16} />
                      </div>
                    </li>
                  ))}
            </ul>
          </Setting>

          {user && (
            <Setting id="certificates" title="My certificates" description="Certificates your college issued you. Choose which show on your public profile.">
              <CertificatesPanel username={user.username} onSignedOut={toSignIn} />
            </Setting>
          )}

          {user && (
            <Setting id="orders" title="Orders & bookings" description="Prints, tickets, classes and stays">
              <div className={`${styles.panel} ${styles.devices}`}>
                <div className={styles.device}>
                  <p className={styles.muted}>Everything you ordered, and where it is now.</p>
                  <ButtonLink href="/orders" variant="secondary">
                    Open
                  </ButtonLink>
                </div>
              </div>
            </Setting>
          )}

          {user && (
            <Setting id="payments" title="Payments" description="What you paid and any refunds">
              <div className={`${styles.panel} ${styles.devices}`}>
                <div className={styles.device}>
                  <p className={styles.muted}>Every payment, with its payment ID and the order it was for.</p>
                  <ButtonLink href="/payments" variant="secondary">
                    Open
                  </ButtonLink>
                </div>
              </div>
            </Setting>
          )}

          {user && (
            <Setting id="invoices" title="Invoices" description="GST invoices and credit notes">
              <div className={`${styles.panel} ${styles.devices}`}>
                <div className={styles.device}>
                  <p className={styles.muted}>The invoice for every paid order and booking, and a credit note for each refund, as PDFs.</p>
                  <ButtonLink href="/invoices" variant="secondary">
                    Open
                  </ButtonLink>
                </div>
              </div>
            </Setting>
          )}

          {user && (
            <Setting id="work" title="Work" description="Team invites and businesses you help run">
              <div className={`${styles.panel} ${styles.devices}`}>
                <div className={styles.device}>
                  <p className={styles.muted}>Accept invites from business owners, and see what you can do at each.</p>
                  <ButtonLink href="/work" variant="secondary">
                    Open
                  </ButtonLink>
                </div>
              </div>
            </Setting>
          )}

          {user && freelancing && (
            <Setting id="freelancing" title="Freelancing" description={freelancing === "started" ? "Your gigs, offers and freelance orders" : "Sell your skills as gigs"}>
              <div className={`${styles.panel} ${styles.devices}`}>
                <div className={styles.device}>
                  <p className={styles.muted}>
                    {freelancing === "started" ? "Your profile, gigs, orders, offers and how you’re paid." : "Make gigs people can order, and get paid once they approve the work."}
                  </p>
                  <ButtonLink href="/freelance" variant="secondary">
                    {freelancing === "started" ? "Open" : "Get started"}
                  </ButtonLink>
                </div>
              </div>
            </Setting>
          )}

          {user && (
            <Setting id="activity" title="Activity status" description="Like Instagram: in chats, people see when you were last active.">
              <div className={styles.panel}>
                <Switch
                  checked={user.showActivity}
                  disabled={savingActivity}
                  onChange={changeActivity}
                  description={
                    user.showActivity
                      ? "People you chat with can see when you were last active."
                      : "No one sees when you're active, and you won't see when others are."
                  }
                >
                  Show activity status
                </Switch>
              </div>
            </Setting>
          )}

          {user && (
            <Setting id="alerts" title="Phone alerts" description="What the Ruxstar app may alert you about. Everything still shows under Notifications.">
              <AlertsPanel onSignedOut={toSignIn} />
            </Setting>
          )}

          {user && (
            <Setting id="interests" title="Your interests" description="What you see more of in your feed.">
              <div className={`${styles.panel} ${styles.devices}`}>
                <div className={styles.device}>
                  <p className={styles.muted}>Pick what you like. Only you can see this.</p>
                  <ButtonLink href="/interests" variant="secondary">
                    Open
                  </ButtonLink>
                </div>
              </div>
            </Setting>
          )}

          {user && (
            <Setting id="blocked" title="Blocked accounts" description="People you blocked can't see your posts, comment, follow or message you.">
              <div className={`${styles.panel} ${styles.devices}`}>
                <div className={styles.device}>
                  <p className={styles.muted}>See who you blocked, and unblock them.</p>
                  <ButtonLink href="/blocked" variant="secondary">
                    Open
                  </ButtonLink>
                </div>
              </div>
            </Setting>
          )}

          {user && (
            <Setting id="support" title="Help & support" description="Questions about orders, payments, verification or your account.">
              <div className={`${styles.panel} ${styles.devices}`}>
                <div className={styles.device}>
                  <p className={styles.muted}>Message the Ruxstar team and see your tickets.</p>
                  <ButtonLink href="/support" variant="secondary">
                    Open
                  </ButtonLink>
                </div>
                <div className={styles.device}>
                  <p className={styles.muted}>Your phone number can only be changed by the Ruxstar team.</p>
                  <ButtonLink href={contactSupport("account")} variant="secondary">
                    Change number
                  </ButtonLink>
                </div>
              </div>
            </Setting>
          )}

          {user && (
            <Setting id="password" title="Password" description="Change it here, or reset it from the sign-in page.">
              <PasswordPanel phone={user.phone.replace(/^\+91/, "")} onSignedOut={toSignIn} />
            </Setting>
          )}

          {user && (
            <Setting id="delete" title="Delete account" description="Permanently remove your Ruxstar account.">
              <DeletePanel
                onDeleted={() => {
                  toast("Your account is deleted.", "success");
                  router.replace("/signin");
                }}
                onSignedOut={toSignIn}
              />
            </Setting>
          )}
        </>
      )}
    </div>
  );
}
