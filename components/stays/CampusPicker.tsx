"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui";
import { listInstitutions, type InstitutionCard } from "@/lib/api/institutions";
import { getProperty } from "@/lib/api/stays";
import { distanceText } from "@/lib/stays";
import { setCampus, useCampus } from "./campus";
import events from "@/components/events/events.module.css";
import order from "@/components/shop/order.module.css";
import social from "@/components/social/social.module.css";
import styles from "./stays.module.css";

const DEBOUNCE_MS = 300;
const SHOWN = 6;

/** Picks the college distances are measured from. Changing it changes every distance on the page. */
export function CampusPicker() {
  const campus = useCampus();
  const [text, setText] = useState("");
  const [found, setFound] = useState<{ q: string; items: InstitutionCard[] | null } | null>(null);
  const q = text.trim().slice(0, 120);

  useEffect(() => {
    if (q.length < 2) return;
    let gone = false;
    const t = setTimeout(() => {
      listInstitutions({ q }).then(
        (page) => !gone && setFound({ q, items: page.items.slice(0, SHOWN) }),
        () => !gone && setFound({ q, items: null }),
      );
    }, DEBOUNCE_MS);
    return () => {
      gone = true;
      clearTimeout(t);
    };
  }, [q]);

  if (campus) {
    return (
      <div className={styles.campus}>
        <span className={styles.campusName}>
          <Icon name="map-pin" size={18} />
          <span>{`Distance from ${campus.name}`}</span>
        </span>
        <button
          type="button"
          className={events.textLink}
          onClick={() => {
            setText("");
            setCampus(null);
          }}
        >
          Change college
        </button>
        <span className={order.faint}>In a straight line. Map data © OpenStreetMap</span>
      </div>
    );
  }
  const now = q.length >= 2 && found?.q === q ? found : null;
  return (
    <div className={styles.campusPick}>
      <label className={social.searchBox}>
        <Icon name="map-pin" size={20} />
        <input
          className={social.searchInput}
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Your college, to see how far places are"
          aria-label="Your college"
          autoComplete="off"
          maxLength={120}
        />
      </label>
      <div role="status">
        {now?.items === null && <p className={order.small}>Couldn’t search colleges. Try again.</p>}
        {now?.items?.length === 0 && <p className={order.small}>No college on Ruxstar starts with that.</p>}
      </div>
      {!!now?.items?.length && (
        <ul className={styles.campusList} aria-label="Colleges">
          {now.items.map((i) => (
            <li key={i.id}>
              <button type="button" onClick={() => setCampus({ id: i.id, name: i.name })}>
                <strong>{i.name}</strong>
                <span className={order.small}>{i.city}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** How far one property is from the college picked, worked out again when it changes. */
export function CampusDistance({ propertyId }: { propertyId: string }) {
  const campus = useCampus();
  const [got, setGot] = useState<{ key: string; km: number | null } | null>(null);
  const campusId = campus?.id;
  const key = `${propertyId}|${campusId}`;

  useEffect(() => {
    if (!campusId) return;
    let gone = false;
    getProperty(propertyId, campusId).then(
      (p) => !gone && setGot({ key, km: p.distanceKm ?? null }),
      () => !gone && setGot({ key, km: null }),
    );
    return () => {
      gone = true;
    };
  }, [propertyId, campusId, key]);

  return (
    <section className={order.section}>
      <h2 className={order.overline}>Distance from your college</h2>
      {campus && <strong role="status">{got?.key === key ? distanceText(got.km, campus.name) : "Checking the distance…"}</strong>}
      <CampusPicker />
    </section>
  );
}
