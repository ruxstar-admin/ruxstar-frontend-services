"use client";

import { useState } from "react";
import { Button, Icon } from "@/components/ui";
import { cityAt } from "@/lib/api/account";
import vendor from "@/components/vendor/vendor.module.css";

type Point = { lat: number; lng: number };

/** Pinning the venue from where the organiser stands, so "Open in maps" goes to the exact spot. Optional. Same as the app. */
export function VenuePin({ point, onPin }: { point: Point | null; onPin: (point: Point | null, city?: string) => void }) {
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const locate = () => {
    setNote(null);
    if (!navigator.geolocation) return setNote("This browser can’t find your location. The address is enough.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const at = { lat: Math.round(coords.latitude * 1e6) / 1e6, lng: Math.round(coords.longitude * 1e6) / 1e6 };
        const found = await cityAt(at.lat, at.lng).catch(() => null);
        onPin(at, found?.city ?? undefined);
        setLocating(false);
      },
      (err) => {
        setNote(err.code === err.PERMISSION_DENIED ? "Location is off for this site. Allow it in your browser, or leave the pin out." : "Couldn’t get your location. Try again, or leave the pin out.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
    );
  };

  return (
    <div className={vendor.field}>
      <div className={vendor.actions}>
        <Button variant="secondary" icon={<Icon name="locate" size={16} />} loading={locating} onClick={locate}>
          {point ? "Pin my location again" : "Pin my current location"}
        </Button>
        {point && (
          <Button variant="ghost" disabled={locating} onClick={() => onPin(null)}>
            Remove the pin
          </Button>
        )}
      </div>
      <p className={vendor.faint} role="status">
        {note ?? (point ? "Pinned. People get directions to this exact spot." : "At the venue now? Pin it, so people get directions to the exact spot.")}
      </p>
    </div>
  );
}
