"use client";

import { InstitutionMark } from "@/components/institutions/InstitutionRow";
import { Managed, NotVerifiedNote, Tile } from "@/components/institutions/manage";
import { Tag } from "@/components/ui";
import { cardLine, manageHref, plural, STATUS_LABEL } from "@/lib/institutions";
import vendor from "@/components/vendor/vendor.module.css";

/** Where an institution's representatives run it: its page, representatives, students, clubs and money. */
export function ManageScreen({ id }: { id: string }) {
  return (
    <Managed id={id} hub>
      {(i) => (
        <>
          <div className={vendor.head}>
            <div className={vendor.identity}>
              <InstitutionMark name={i.name} logo={i.logo} />
              <h1 className={vendor.title}>{i.name}</h1>
              <span className={vendor.muted}>{cardLine(i)}</span>
            </div>
            <Tag tone={STATUS_LABEL[i.status].tone}>{STATUS_LABEL[i.status].label}</Tag>
          </div>
          <NotVerifiedNote institution={i} />
          <ul className={vendor.tiles}>
            <Tile href={manageHref(i, "requests")} icon="users" title="Join requests" line="Students asking to be linked. Approve them or turn them down." />
            <Tile href={manageHref(i, "students")} icon="school" title="Students" line={`${plural(i.studentCount, "linked student")}.`} />
            <Tile href={manageHref(i, "roster")} icon="book" title="Student roster" line="Your private list of students. Join requests are checked against it." />
            <Tile href={`/communities/${i.communityId}/events`} icon="ticket" title="Events" line="Free or paid events for its students and anyone else. Make one, sell tickets, check people in." />
            <Tile href={manageHref(i, "clubs")} icon="chat" title="Clubs" line={i.clubCount ? `${plural(i.clubCount, "club")}. Start another.` : "Start a club for its students."} />
            <Tile href={manageHref(i, "club-proposals")} icon="users" title="Club proposals" line="Clubs students suggest. Approve one with a head, or turn it down." />
            <Tile href={manageHref(i, "certificates")} icon="verified" title="Certificates and records" line="Issue certificates, marksheets, achievements and reviews to Passports, one or many. Correct or revoke them." />
            <Tile href={manageHref(i, "welcome-kit")} icon="school" title="Welcome kit" line="Ruxstar's QR code, poster and welcome post for the campus. Review and approve it." />
            <Tile href={manageHref(i, "ambassadors")} icon="star" title="Campus ambassadors" line="Students applying to represent Ruxstar on campus. Back the ones you trust." />
            <Tile href={manageHref(i, "representatives")} icon="verified" title="Representatives" line="Who manages it with you. Add someone; Ruxstar checks them." />
            <Tile href={manageHref(i, "earnings")} icon="wallet" title="Earnings" line="Its share of what students buy, ticket money from its events, the bank account and statements." />
            <Tile href={manageHref(i, "edit")} icon="edit" title="Edit college" line="Name, address, about, website, logo and cover." />
          </ul>
        </>
      )}
    </Managed>
  );
}
