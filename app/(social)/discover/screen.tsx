"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, ButtonLink, Icon } from "@/components/ui";
import { CategoryGrid } from "@/components/discover/CategoryGrid";
import { Empty } from "@/components/social/PostList";
import { useMe, useOnSignedOut } from "@/components/social/session";
import { useNearEnd, usePages } from "@/components/social/use-pages";
import { FilterRow, FilterSelect } from "@/components/shop/FilterSelect";
import { NearestShop } from "@/components/shop/NearestShop";
import { ShopCard, ShopCardSkeleton } from "@/components/shop/ShopCard";
import { formError } from "@/lib/api/account";
import { PLACE_KINDS, type PlaceKind } from "@/lib/appointments";
import {
  betaLabel,
  betaModules,
  discoverCatalog,
  GUEST_MODULES,
  MODULE_LABEL,
  shops,
  type BusinessModule,
  type Category,
  type PodProduct,
  type ShopFilters,
} from "@/lib/api/shops";
import social from "@/components/social/social.module.css";
import styles from "@/components/shop/shop.module.css";

const DEBOUNCE_MS = 300;
/** Categories the website can show; the rest say "coming soon". */
const OPEN_ON_WEB: BusinessModule[] = ["pod", "events", "coaching", "turf", "stays", "shop", "grocery", "gigs", "salon", "clinic", "halls", "gym"];

/** Its own chunk: people who never open Events don't download it. */
const EventResults = dynamic(() => import("@/components/events/EventResults"), {
  loading: () => (
    <div className={styles.grid} aria-busy>
      <ShopCardSkeleton />
      <ShopCardSkeleton />
    </div>
  ),
});

const CourseResults = dynamic(() => import("@/components/coaching/CourseResults"), {
  loading: () => (
    <div className={styles.grid} aria-busy>
      <ShopCardSkeleton />
      <ShopCardSkeleton />
    </div>
  ),
});

const GroundResults = dynamic(() => import("@/components/turf/GroundResults"), {
  loading: () => (
    <div className={styles.grid} aria-busy>
      <ShopCardSkeleton />
      <ShopCardSkeleton />
    </div>
  ),
});

const PropertyResults = dynamic(() => import("@/components/stays/PropertyResults"), {
  loading: () => (
    <div className={styles.grid} aria-busy>
      <ShopCardSkeleton />
      <ShopCardSkeleton />
    </div>
  ),
});

const PlaceResults = dynamic(() => import("@/components/appointments/PlaceResults"), {
  loading: () => (
    <div className={styles.grid} aria-busy>
      <ShopCardSkeleton />
      <ShopCardSkeleton />
    </div>
  ),
});

const VenueResults = dynamic(() => import("@/components/halls/VenueResults"), {
  loading: () => (
    <div className={styles.grid} aria-busy>
      <ShopCardSkeleton />
      <ShopCardSkeleton />
    </div>
  ),
});

const GymResults = dynamic(() => import("@/components/gym/GymResults"), {
  loading: () => (
    <div className={styles.grid} aria-busy>
      <ShopCardSkeleton />
      <ShopCardSkeleton />
    </div>
  ),
});

const StoreResults = dynamic(() => import("@/components/store/StoreResults"), {
  loading: () => (
    <div className={styles.grid} aria-busy>
      <ShopCardSkeleton />
      <ShopCardSkeleton />
    </div>
  ),
});

const GigResults = dynamic(() => import("@/components/gigs/GigResults"), {
  loading: () => (
    <div className={styles.grid} aria-busy>
      <ShopCardSkeleton />
      <ShopCardSkeleton />
    </div>
  ),
});

const AllBusinesses = dynamic(() => import("@/components/discover/AllBusinesses"), {
  loading: () => (
    <div className={styles.grid} aria-busy>
      <ShopCardSkeleton />
      <ShopCardSkeleton />
    </div>
  ),
});

function Results({ filters }: { filters: ShopFilters }) {
  const onSignedOut = useOnSignedOut();
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => shops(filters, cursor));
  const sentinel = useNearEnd(more, hasMore && !error);

  useEffect(() => {
    if (error) onSignedOut(error);
  }, [error, onSignedOut]);

  if (loading) {
    return (
      <div className={styles.grid} aria-busy>
        <ShopCardSkeleton />
        <ShopCardSkeleton />
        <ShopCardSkeleton />
      </div>
    );
  }
  if (error && items.length === 0) {
    return (
      <div className={social.failed} role="alert">
        <p>{formError(error).message}</p>
        <Button variant="secondary" onClick={reload}>
          Try again
        </Button>
      </div>
    );
  }
  if (items.length === 0) {
    const searching = Boolean(filters.q || filters.product);
    return (
      <Empty title={searching ? "No businesses match" : "No businesses yet"}>
        <p>{searching ? "Try another product or name." : "Businesses on Ruxstar show up here as soon as they open."}</p>
      </Empty>
    );
  }

  return (
    <>
      <ul className={styles.grid}>
        {items.map((shop, i) => (
          <li key={shop.id}>
            <ShopCard shop={shop} index={i} eager={i < 3} />
          </li>
        ))}
      </ul>
      {hasMore && <div ref={sentinel} className={social.sentinel} aria-hidden />}
      {loadingMore && (
        <div className={styles.grid} aria-busy>
          <ShopCardSkeleton />
        </div>
      )}
    </>
  );
}

/** One of your own lists. Words only: the icons belong to the categories below. */
function Shortcut({ href, label, spoken }: { href: string; label: string; spoken: string }) {
  return (
    <Link href={href} className={styles.shortcut} aria-label={spoken}>
      {label}
    </Link>
  );
}

const SEARCH_HINT: Partial<Record<BusinessModule, { placeholder: string; label: string }>> = {
  pod: { placeholder: "Shop, what they print, or a city", label: "Search print shops" },
  events: { placeholder: "Event, organiser or city", label: "Search events" },
  coaching: { placeholder: "Course or institute", label: "Search courses" },
  turf: { placeholder: "Ground or business", label: "Search grounds" },
  stays: { placeholder: "PG, hostel or business", label: "Search PGs and hostels" },
  shop: { placeholder: "Shop name", label: "Search shops" },
  grocery: { placeholder: "Store or product", label: "Search grocery stores" },
  gigs: { placeholder: "Gig or freelancer", label: "Search freelancers" },
  salon: { placeholder: "Salon, spa or business", label: "Search salons" },
  clinic: { placeholder: "Clinic or business", label: "Search clinics" },
  halls: { placeholder: "Venue, hall or business", label: "Search function halls" },
  gym: { placeholder: "Gym or business", label: "Search gyms" },
};
const HOSPITAL_HINT = { placeholder: "Hospital or business", label: "Search hospitals" };

/**
 * Businesses customers can order from: every kind at once, until they pick a type and then what it offers. Same as the app's
 * Discover tab. Signed out, everything the API lists without an account can be browsed; print shops ask to sign in.
 */
export function DiscoverScreen({ initialCategory = null }: { initialCategory?: BusinessModule | null }) {
  const onSignedOut = useOnSignedOut();
  const me = useMe();
  const [guest, setGuest] = useState(false);
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<BusinessModule | null>(initialCategory);
  /** Within clinics: hospitals only. */
  const [hospitals, setHospitals] = useState(false);
  const [product, setProduct] = useState<PodProduct | "">("");
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [products, setProducts] = useState<{ id: PodProduct; label: string }[]>([]);
  const [catalogError, setCatalogError] = useState<unknown>(null);
  const [catalogTry, setCatalogTry] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [text]);

  const who = me === undefined ? undefined : (me?.id ?? null);
  useEffect(() => {
    let live = true;
    discoverCatalog(who).then(
      (c) => {
        if (!live) return;
        setCategories(c.categories);
        setProducts(c.podProducts);
        setGuest(c.guest);
        setCatalogError(null);
      },
      (err) => {
        if (live && !onSignedOut(err)) setCatalogError(err);
      },
    );
    return () => {
      live = false;
    };
  }, [catalogTry, onSignedOut, who]);

  const known = categories ?? [];
  const beta = betaModules(known);
  const isLive = (module: BusinessModule) => known.some((c) => c.module === module && c.live);
  const browsable = known
    .filter((c) => c.live && OPEN_ON_WEB.includes(c.module) && (!guest || GUEST_MODULES.includes(c.module)))
    .map((c) => c.module);
  const types = categories ? known.map((c) => c.module) : category ? [category] : [];
  const picked = known.find((c) => c.module === category);
  const comingSoon = picked ? !picked.live || !OPEN_ON_WEB.includes(picked.module) : false;
  const printOpen = isLive("pod") && category !== "pod";
  const shown = comingSoon ? null : category;
  const placeKind: PlaceKind = shown === "salon" ? "salon" : hospitals ? "hospital" : "clinic";
  const placeKinds = (Object.keys(PLACE_KINDS) as PlaceKind[]).filter((k) => k === placeKind || isLive(PLACE_KINDS[k].module));
  const hint = (shown === "clinic" && hospitals && HOSPITAL_HINT) || (shown && SEARCH_HINT[shown]) || { placeholder: "Search all businesses", label: "Search businesses" };
  const filters: ShopFilters = { ...(q ? { q } : {}), ...(category === "pod" && product ? { product } : {}) };

  const pickCategory = (next: BusinessModule | null) => {
    setCategory(next);
    setHospitals(false);
    setProduct("");
  };
  const pickPlaceKind = (next: PlaceKind) => {
    pickCategory(PLACE_KINDS[next].module);
    setHospitals(next === "hospital");
  };

  return (
    <div className={styles.page}>
      <h1 className="sr-only">Discover</h1>
      {!guest && me !== null && (
        <nav className={styles.shortcuts} aria-label="Your bookings and orders">
          <span className={styles.shortcutsTitle}>Yours</span>
          {isLive("events") && <Shortcut href="/tickets" label="Tickets" spoken="Your tickets" />}
          {isLive("coaching") && <Shortcut href="/classes" label="Classes" spoken="Your classes" />}
          {isLive("turf") && <Shortcut href="/bookings" label="Grounds" spoken="Your ground bookings" />}
          {isLive("stays") && <Shortcut href="/reservations" label="Stays" spoken="Your stays" />}
          {(isLive("salon") || isLive("clinic")) && (
            <Shortcut href={isLive("salon") ? "/appointments" : "/appointments?module=clinic"} label="Appointments" spoken="Your appointments" />
          )}
          {isLive("halls") && <Shortcut href="/hall-bookings" label="Halls" spoken="Your hall bookings" />}
          {isLive("gym") && <Shortcut href="/gym-memberships" label="Gym" spoken="Your gym memberships" />}
          {shown === "shop" && <Shortcut href="/cart" label="Cart" spoken="Your cart" />}
          {shown === "grocery" && <Shortcut href="/grocery/cart" label="Cart" spoken="Your grocery cart" />}
          <Shortcut
            href={shown === "shop" ? "/orders?tab=shops" : shown === "grocery" ? "/orders?tab=grocery" : shown === "gigs" ? "/orders?tab=freelance" : "/orders"}
            label="Orders"
            spoken={shown === "gigs" ? "Your freelance orders" : shown === "grocery" ? "Your grocery orders" : "Your orders"}
          />
          <Shortcut href="/payments" label="Payments" spoken="Your payments" />
        </nav>
      )}
      <label className={social.searchBox}>
        <Icon name="search" size={20} />
        <input
          className={social.searchInput}
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={hint.placeholder}
          aria-label={hint.label}
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      <FilterRow label="Filters">
        <FilterSelect
          label="Type of business"
          value={category ?? ""}
          onChange={(next) => pickCategory(next || null)}
          options={[{ value: "", label: "All businesses" }, ...types.map((m) => ({ value: m, label: betaLabel(MODULE_LABEL[m], beta.has(m)) }))]}
        />
        {shown === "pod" && (
          <FilterSelect
            label="What they print"
            value={product}
            onChange={setProduct}
            options={[{ value: "", label: "All print" }, ...products.map((p) => ({ value: p.id, label: p.label }))]}
          />
        )}
        {category !== null && (
          <button type="button" className={`${styles.mutedLink} ${styles.clear}`} aria-label="Clear type of business" onClick={() => pickCategory(null)}>
            Clear
          </button>
        )}
      </FilterRow>
      {comingSoon && picked ? (
        <Empty title={`${MODULE_LABEL[picked.module]} coming soon`}>
          <p>
            {picked.label} open on Ruxstar soon.{printOpen && " Print shops are open now."}
          </p>
          {printOpen && (
            <Button variant="secondary" onClick={() => pickCategory("pod")}>
              See print shops
            </Button>
          )}
        </Empty>
      ) : shown === "events" ? (
        <EventResults q={q} />
      ) : shown === "coaching" ? (
        <CourseResults q={q} />
      ) : shown === "turf" ? (
        <GroundResults q={q} />
      ) : shown === "stays" ? (
        <PropertyResults q={q} />
      ) : shown === "shop" || shown === "grocery" ? (
        <StoreResults key={shown} q={q} module={shown} />
      ) : shown === "gigs" ? (
        <GigResults q={q} />
      ) : shown === "salon" || shown === "clinic" ? (
        <PlaceResults kind={placeKind} kinds={placeKinds} onKind={pickPlaceKind} q={q} />
      ) : shown === "halls" ? (
        <VenueResults q={q} />
      ) : shown === "gym" ? (
        <GymResults q={q} />
      ) : shown === "pod" && guest ? (
        <Empty title="Sign in to see print shops">
          <p>Events, courses, grounds, stays, local shops, grocery stores, freelancers, salons, clinics, function halls and gyms are open to browse without an account.</p>
          <ButtonLink href={`/signin?next=${encodeURIComponent("/discover?category=pod")}`}>Sign in</ButtonLink>
        </Empty>
      ) : shown === "pod" ? (
        <>
          <NearestShop key={product} product={product} />
          <Results key={`${q}|${product}`} filters={filters} />
        </>
      ) : categories ? (
        <>
          <CategoryGrid modules={known.filter((c) => c.live).map((c) => c.module)} beta={beta} onPick={pickCategory} />
          <AllBusinesses key={q} modules={browsable} beta={beta} q={q} onPick={pickCategory} />
        </>
      ) : catalogError ? (
        <div className={social.failed} role="alert">
          <p>{formError(catalogError).message}</p>
          <Button
            variant="secondary"
            onClick={() => {
              setCatalogError(null);
              setCatalogTry((n) => n + 1);
            }}
          >
            Try again
          </Button>
        </div>
      ) : (
        <div className={styles.grid} aria-busy>
          <ShopCardSkeleton />
          <ShopCardSkeleton />
          <ShopCardSkeleton />
        </div>
      )}
    </div>
  );
}
