import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { issuedDate } from "@/components/certificates/CertificateCard";
import styles from "@/components/certificates/certificates.module.css";
import vendor from "@/components/vendor/vendor.module.css";
import { Icon } from "@/components/ui";
import { API_URL } from "@/lib/api/client";
import { CREDENTIAL_ID, type CertificateCheck } from "@/lib/api/colleges";
import { kindLabel } from "@/lib/records";
import { exact } from "@/lib/time";
import { VerifyForm } from "../form";

type Props = { params: Promise<{ credentialId: string }> };

const loadCheck = cache(async (credentialId: string): Promise<CertificateCheck | null> => {
  if (!CREDENTIAL_ID.test(credentialId)) return null;
  const res = await fetch(`${API_URL}/v1/social/certificates/verify/${encodeURIComponent(credentialId)}`, {
    headers: { "X-Client": "web" },
    // A revoked record must never read as valid, so every check asks the API.
    cache: "no-store",
  });
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error(`Certificate check failed with ${res.status}`);
  return ((await res.json()) as { data: CertificateCheck }).data;
});

const idOf = async (params: Props["params"]) => decodeURIComponent((await params).credentialId).trim().toUpperCase();

/** Names a student, so it is kept out of search results; the person sharing the link decides who sees it. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const check = await loadCheck(await idOf(params));
  return {
    title: check ? `${check.title} · Certificate check · Ruxstar` : "Certificate not found · Ruxstar",
    robots: { index: false },
  };
}

export default async function CertificateCheckPage({ params }: Props) {
  const credentialId = await idOf(params);
  const check = await loadCheck(credentialId);

  if (!check) {
    return (
      <div className={styles.check}>
        <p className={styles.verdict} data-tone="danger">
          <Icon name="alert" size={24} />
          No certificate has this ID
        </p>
        <p className={vendor.muted}>{`Nothing on Ruxstar has the credential ID ${credentialId}. Check it for typos, or ask the person who shared it.`}</p>
        <VerifyForm initial={credentialId} />
      </div>
    );
  }

  const valid = check.status === "valid";
  return (
    <div className={styles.check}>
      <p className={styles.verdict} data-tone={valid ? "success" : "danger"}>
        <Icon name={valid ? "verified" : "alert"} size={24} />
        {`This ${kindLabel(check.kind).toLowerCase()} ${valid ? "is real" : "was revoked"}`}
      </p>
      <p className={vendor.muted}>
        {valid
          ? `${check.college.name} issued it on Ruxstar.`
          : `${check.college.name} took it back${check.revokedAt ? ` on ${exact(check.revokedAt)}` : ""}. It no longer counts.`}
      </p>
      <dl className={styles.facts}>
        <div>
          <dt>Issued to</dt>
          <dd>{check.student.username ? <Link href={`/u/${check.student.username}`}>{check.student.name}</Link> : check.student.name}</dd>
        </div>
        <div>
          <dt>{kindLabel(check.kind)}</dt>
          <dd>{check.title}</dd>
        </div>
        {check.description && (
          <div>
            <dt>Details</dt>
            <dd className={styles.description}>{check.description}</dd>
          </div>
        )}
        <div>
          <dt>Issued by</dt>
          <dd>{`${check.issuer.name}, ${check.college.name}`}</dd>
        </div>
        <div>
          <dt>Issued on</dt>
          <dd>{issuedDate(check.issuedOn)}</dd>
        </div>
        {check.version > 1 && (
          <div>
            <dt>Version</dt>
            <dd>{`${check.version}, the latest`}</dd>
          </div>
        )}
        <div>
          <dt>Credential ID</dt>
          <dd>
            <code>{check.credentialId}</code>
          </dd>
        </div>
      </dl>
      <Link href="/certificates/verify">Check another certificate</Link>
    </div>
  );
}
