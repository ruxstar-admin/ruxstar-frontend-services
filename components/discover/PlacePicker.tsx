"use client";

import { useState, type FormEvent } from "react";
import { Button, Icon } from "@/components/ui";
import { useMe } from "@/components/social/session";
import { cityAt, cityOfPin, formError } from "@/lib/api/account";
import { isPin, setPlace, type Place } from "@/lib/place";
import styles from "./discover.module.css";

/** Which city Discover shows: by name, by PIN code, or from the browser's location when they choose to share it. */
export function PlacePicker({ place }: { place: Place | null }) {
  const me = useMe();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const pick = (next: Place | null) => {
    setPlace(next);
    setOpen(false);
    setText("");
    setProblem(null);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const typed = text.trim().replace(/\s+/g, " ");
    if (/^\d/.test(typed) ? !isPin(typed.replace(/ /g, "")) : typed.length < 2) {
      setProblem("Type a city name or a 6-digit PIN code.");
      return;
    }
    if (!/^\d/.test(typed)) return pick({ city: typed.slice(0, 60), pincode: null });
    const pincode = typed.replace(/ /g, "");
    setBusy(true);
    setProblem(null);
    try {
      const city = await cityOfPin(pincode);
      if (city) pick({ city, pincode });
      else setProblem("We couldn’t find that PIN code. Type the city’s name instead.");
    } catch (err) {
      setProblem(formError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const locate = () => {
    if (!("geolocation" in navigator)) return setProblem("This browser can’t share where you are. Type your city instead.");
    setBusy(true);
    setProblem(null);
    navigator.geolocation.getCurrentPosition(
      (p) =>
        cityAt(p.coords.latitude, p.coords.longitude)
          .then(({ city }) => (city ? pick({ city, pincode: null }) : setProblem("We couldn’t tell which city that is. Type it instead.")))
          .catch((err) => setProblem(formError(err).message))
          .finally(() => setBusy(false)),
      () => {
        setBusy(false);
        setProblem("Couldn’t get your location. Type your city or PIN code instead.");
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 600_000 },
    );
  };

  return (
    <div className={styles.place}>
      <button type="button" className={styles.placeButton} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name="map-pin" size={18} />
        <span>{place ? [place.city, place.pincode].filter(Boolean).join(" · ") : "All cities"}</span>
        <span className={styles.placeChange}>{place ? "Change" : "Choose city or PIN"}</span>
      </button>
      {open && (
        <form className={styles.placeForm} onSubmit={(e) => void save(e)}>
          <input
            className={styles.placeInput}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="City or PIN code"
            aria-label="City or PIN code"
            autoComplete="postal-code"
            maxLength={60}
            autoFocus
          />
          <Button type="submit" loading={busy}>
            Show
          </Button>
          {me && (
            <Button type="button" variant="secondary" disabled={busy} onClick={locate}>
              Use my location
            </Button>
          )}
          {place && (
            <Button type="button" variant="ghost" onClick={() => pick(null)}>
              All cities
            </Button>
          )}
          {problem && (
            <p className={styles.placeProblem} role="alert">
              {problem}
            </p>
          )}
          <p className={styles.placeNote}>Your address is checked again when you order. Map data © OpenStreetMap contributors.</p>
        </form>
      )}
    </div>
  );
}
