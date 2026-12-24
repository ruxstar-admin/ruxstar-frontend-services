"use client";

import Link from "next/link";
import { CampusAmbassadors } from "@/components/communities/Ambassadors";
import { CommunityFrame } from "@/components/communities/CommunityFrame";
import { Skeleton } from "@/components/ui";
import { useLoad } from "@/components/vendor/use-load";
import type { Community } from "@/lib/api/communities";
import { getInstitution } from "@/lib/api/institutions";
import { plural, TYPE_LABEL } from "@/lib/institutions";
import { exact } from "@/lib/time";
import styles from "@/components/institutions/institutions.module.css";

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** A college's page details live on its institution. */
function CollegeAbout({ institutionId }: { institutionId: string }) {
  const { data: i, error } = useLoad(() => getInstitution(institutionId), institutionId);
  if (error) return <p className={styles.line}>Its details couldn’t load. Try again in a moment.</p>;
  if (!i) return <Skeleton height={160} radius={16} />;
  return (
    <>
      {i.about && <p className={styles.about}>{i.about}</p>}
      <dl className={styles.facts}>
        <Fact label="Kind">{TYPE_LABEL[i.type]}</Fact>
        <Fact label="Address">{i.address}</Fact>
        {i.website && (
          <Fact label="Website">
            <a href={i.website} target="_blank" rel="noopener noreferrer nofollow">
              {i.website.replace(/^https?:\/\//, "")}
            </a>
          </Fact>
        )}
        {i.registrationNo && <Fact label="Registration">{i.registrationNo}</Fact>}
        <Fact label="Students">{plural(i.studentCount, "linked student")}</Fact>
        <Fact label="Clubs">{plural(i.clubCount, "club")}</Fact>
      </dl>
    </>
  );
}

function About({ community: c }: { community: Community }) {
  if (c.college) {
    return (
      <>
        <CollegeAbout institutionId={c.college.institutionId} />
        <CampusAmbassadors community={c} />
      </>
    );
  }
  return (
    <>
      {c.about ? <p className={styles.about}>{c.about}</p> : <p className={styles.line}>No description yet.</p>}
      <dl className={styles.facts}>
        {c.parent && (
          <Fact label="College">
            <Link href={`/communities/${c.parent.id}`}>{c.parent.name}</Link>
          </Fact>
        )}
        <Fact label="Started">{exact(c.createdAt)}</Fact>
      </dl>
    </>
  );
}

/** What a community is about; for a college, its address, website, registration and campus ambassadors too. */
export function CommunityAboutScreen({ id, initial }: { id: string; initial: Community | null }) {
  return (
    <CommunityFrame id={id} initial={initial} tab="about">
      {(community) => <About community={community} />}
    </CommunityFrame>
  );
}
