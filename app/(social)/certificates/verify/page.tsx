import type { Metadata } from "next";
import styles from "@/components/certificates/certificates.module.css";
import vendor from "@/components/vendor/vendor.module.css";
import { VerifyForm } from "./form";

const description = "Check a certificate a college issued on Ruxstar by its credential ID: who it was issued to, by whom and when, and whether it still stands.";

export const metadata: Metadata = {
  title: "Check a certificate · Ruxstar",
  description,
  alternates: { canonical: "/certificates/verify" },
  openGraph: { siteName: "Ruxstar", url: "/certificates/verify", title: "Check a certificate", description },
};

export default function VerifyPage() {
  return (
    <div className={styles.check}>
      <h1 className={vendor.title}>Check a certificate</h1>
      <p className={vendor.muted}>Every certificate a college issues on Ruxstar has a credential ID. Enter it to see whether it&apos;s real.</p>
      <VerifyForm />
    </div>
  );
}
