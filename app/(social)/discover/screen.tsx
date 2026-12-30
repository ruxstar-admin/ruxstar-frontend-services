"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useState } from "react";
import { Button, ButtonLink, Icon } from "@/components/ui";
import { CategoryGrid } from "@/components/discover/CategoryGrid";
import { NoMatches } from "@/components/discover/NoMatches";
import { PlacePicker } from "@/components/discover/PlacePicker";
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
import { usePlace } from "@/lib/place";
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

function Results({ filters, onClear }: { filters: ShopFilters; onClear: () => void }) {
  const onSignedOut = useOnSignedOut();
  const { items, loading, loadingMore, hasMore, error, more, reload } = usePages((cursor) => shops(filters, cursor), undefined, `pod|${JSON.stringify(filters)}`);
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
    return (
      <NoMatches
        title="No businesses match"
        none={{ title: "No businesses yet", text: "Businesses on Ruxstar show up here as soon as they open." }}
        narrowed={Boolean(filters.q || filters.product)}
        city={filters.city}
        onClear={onClear}
      >
        Try another product or name.
      </NoMatches>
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
  shop: { placeholder: "Product or shop", label: "Search products and shops" },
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
export function DiscoverScreen() {
  const onSignedOut = useOnSignedOut();
  const me = useMe();
  const [guest, setGuest] = useState(false);
  const place = usePlace();
  const city = place?.city ?? "";
  /** The search and category live in the address, so Back, Refresh and shared links open the same results. */
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const category = OPEN_ON_WEB.find((c) => c === params.get("category")) ?? null;
  /** Within clinics: hospitals only. */
  const hospitals = category === "clinic" && params.get("kind") === "hospital";
  const product = category === "pod" ? ((params.get("product") ?? "") as PodProduct | "") : "";
  const go = (next: { q?: string; category?: BusinessModule | null; hospitals?: boolean; product?: string }) => {
    const to = { q, category, hospitals, product, ...next };
    const search = new URLSearchParams();
    if (to.category) search.set("category", to.category);
    if (to.hospitals) search.set("kind", "hospital");
    if (to.product) search.set("product", to.product);
    if (to.q) search.set("q", to.q);
    window.history.replaceState(null, "", search.size ? `/discover?${search}` : "/discover");
  };
  const [text, setText] = useState(q);
  const [seenQ, setSeenQ] = useState(q);
  if (seenQ !== q) {
    setSeenQ(q);
    if (text.trim() !== q) setText(q);
  }
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [products, setProducts] = useState<{ id: PodProduct; label: string }[]>([]);
  const [catalogError, setCatalogError] = useState<unknown>(null);
  const [catalogTry, setCatalogTry] = useState(0);

  const search = useEffectEvent(() => {
    if (text.trim() !== q) go({ q: text.trim() });
  });
  useEffect(() => {
    const t = setTimeout(search, DEBOUNCE_MS);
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
  const filters: ShopFilters = { ...(city ? { city } : {}), ...(q ? { q } : {}), ...(category === "pod" && product ? { product } : {}) };

  const pickCategory = (next: BusinessModule | null) => {
    go({ category: next, hospitals: false, product: "", q: text.trim() });
  };
  const pickPlaceKind = (next: PlaceKind) => {
    go({ category: PLACE_KINDS[next].module, hospitals: next === "hospital", product: "", q: text.trim() });
  };
  const clearSearch = () => {
    setText("");
    go({ q: "", product: "" });
  };
  const results = { q, city, onClear: clearSearch };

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
      {place !== undefined && <PlacePicker place={place} />}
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
            onChange={(next) => go({ product: next })}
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
      ) : place === undefined ? (
        <div className={styles.grid} aria-busy>
          <ShopCardSkeleton />
          <ShopCardSkeleton />
          <ShopCardSkeleton />
        </div>
      ) : shown === "events" ? (
        <EventResults {...results} />
      ) : shown === "coaching" ? (
        <CourseResults {...results} />
      ) : shown === "turf" ? (
        <GroundResults {...results} />
      ) : shown === "stays" ? (
        <PropertyResults {...results} />
      ) : shown === "shop" || shown === "grocery" ? (
        <StoreResults key={shown} {...results} module={shown} />
      ) : shown === "gigs" ? (
        <GigResults q={q} onClear={clearSearch} />
      ) : shown === "salon" || shown === "clinic" ? (
        <PlaceResults kind={placeKind} kinds={placeKinds} onKind={pickPlaceKind} {...results} />
      ) : shown === "halls" ? (
        <VenueResults {...results} />
      ) : shown === "gym" ? (
        <GymResults {...results} />
      ) : shown === "pod" && guest ? (
        <Empty title="Sign in to see print shops">
          <p>Events, courses, grounds, stays, local shops, grocery stores, freelancers, salons, clinics, function halls and gyms are open to browse without an account.</p>
          <ButtonLink href={`/signin?next=${encodeURIComponent("/discover?category=pod")}`}>Sign in</ButtonLink>
        </Empty>
      ) : shown === "pod" ? (
        <>
          <NearestShop key={product} product={product} />
          <Results key={`${q}|${product}|${city}`} filters={filters} onClear={clearSearch} />
        </>
      ) : categories ? (
        <>
          <CategoryGrid modules={known.filter((c) => c.live).map((c) => c.module)} beta={beta} onPick={pickCategory} />
          <AllBusinesses key={`${q}|${city}`} modules={browsable} beta={beta} {...results} onPick={pickCategory} />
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
