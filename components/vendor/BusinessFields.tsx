"use client";

import { useMemo, useState } from "react";
import { Button, Icon, Input } from "@/components/ui";
import { useOnSignedOut } from "@/components/social/session";
import { cityAt } from "@/lib/api/account";
import { DESCRIPTION_MAX, digitsOnly, type BusinessCatalog, type ProfileErrors, type ProfileField, type ProfileValues } from "@/lib/api/vendor";
import { problemOnLeaving } from "@/lib/vendor-setup";
import { Select, TextArea } from "./parts";
import styles from "./vendor.module.css";

const OTHER_CITY = "Other";

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function geolocate(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject(new Error("unsupported"));
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 });
  });
}

interface BusinessFieldsProps {
  values: ProfileValues;
  errors: ProfileErrors;
  onChange: (patch: Partial<ProfileValues>) => void;
  states: BusinessCatalog["states"];
  namePlaceholder?: string;
  detailHint?: string;
  /** Said under Location: what the address is for. */
  locationNote?: string;
  /** A field was left with something that can't be right. */
  onProblem: (errors: ProfileErrors) => void;
  /** The Ruxstar team corrects only the phone and address, and isn't at the shop. */
  contactOnly?: boolean;
}

const ADDRESS: ProfileField[] = ["doorNo", "building", "street", "area", "pincode"];

/** Name, phone, the location (current location, state, city, address lines) and the description. Same fields as the app. */
export function BusinessFields({ values, errors, onChange, states, namePlaceholder, detailHint, locationNote, onProblem, contactOnly }: BusinessFieldsProps) {
  const onSignedOut = useOnSignedOut();
  const cities = useMemo(() => states.find((s) => s.name === values.state)?.cities ?? [], [states, values.state]);
  const [otherCity, setOtherCity] = useState(() => !!values.city && !cities.some((c) => same(c, values.city)));
  const [locating, setLocating] = useState(false);
  const [locateNote, setLocateNote] = useState<string | null>(null);

  const [fullAddress, setFullAddress] = useState(() => ADDRESS.some((f) => values[f]));
  const showAddress = fullAddress || ADDRESS.some((f) => errors[f]);

  const leaving = (field: ProfileField) => () => {
    const problem = problemOnLeaving(field, values);
    if (problem) onProblem({ [field]: problem });
  };

  const text = (field: ProfileField, clean: (t: string) => string = (t) => t) => (t: string) => onChange({ [field]: clean(t) });

  const locate = async () => {
    setLocating(true);
    setLocateNote(null);
    try {
      const { coords } = await geolocate();
      const point = { lat: coords.latitude, lng: coords.longitude };
      const found = await cityAt(point.lat, point.lng);
      const state = found.city ? states.find((s) => s.cities.some((c) => same(c, found.city!))) : undefined;
      if (!found.city || !state) {
        onChange({ point, ...(found.city ? { city: found.city } : {}) });
        if (found.city) setOtherCity(!cities.some((c) => same(c, found.city!)));
        setLocateNote(`We saved the map point${found.city ? ` near ${found.city}` : ""}. Choose the state and check the city below.`);
        return;
      }
      const city = state.cities.find((c) => same(c, found.city!))!;
      setOtherCity(false);
      setFullAddress(true);
      onChange({ point, state: state.name, city });
      setLocateNote(`Filled from your location (${found.attribution}). Add the door number, building and street.`);
    } catch (err) {
      if (onSignedOut(err)) return;
      const denied = err instanceof GeolocationPositionError && err.code === err.PERMISSION_DENIED;
      setLocateNote(denied ? "Location is off for this site. Allow it in your browser, or fill the address in." : "Could not get your location. Fill the address in instead.");
    } finally {
      setLocating(false);
    }
  };

  return (
    <>
      {!contactOnly && <Input
        label="Business name (required)"
        value={values.name}
        onChange={(e) => text("name")(e.target.value)}
        error={errors.name}
        placeholder={namePlaceholder}
        autoComplete="organization"
        required
        maxLength={80}
      />}
      <Input
        label="Business phone (required)"
        value={values.phone}
        onChange={(e) => text("phone", (t) => digitsOnly(t, 10))(e.target.value)}
        onBlur={leaving("phone")}
        error={errors.phone}
        required
        hint="Customers call this number."
        prefix="+91"
        inputMode="tel"
        autoComplete="tel-national"
        maxLength={10}
      />

      <h2 className={styles.overline}>Location</h2>
      {locationNote && <p className={styles.muted}>{locationNote}</p>}
      {!contactOnly && <div className={styles.actions}>
        <Button variant="secondary" loading={locating} icon={<Icon name="map-pin" size={18} />} onClick={() => void locate()}>
          {values.point ? "Update from current location" : "Use current location"}
        </Button>
      </div>}
      {locateNote && <p className={styles.muted}>{locateNote}</p>}

      <div className={styles.pair} data-even>
        <Select
          label="State (required)"
          value={values.state}
          options={states.map((s) => s.name)}
          placeholder="Choose the state"
          error={errors.state}
          onChange={(state) => {
            if (state === values.state) return;
            setOtherCity(false);
            onChange({ state, city: "" });
          }}
        />
        <Select
          label="City (required)"
          value={otherCity ? OTHER_CITY : (cities.find((c) => same(c, values.city)) ?? "")}
          options={[...cities, OTHER_CITY]}
          placeholder={values.state ? "Choose the city" : "Choose the state first"}
          disabled={!values.state}
          error={otherCity ? undefined : errors.city}
          onChange={(city) => {
            const other = city === OTHER_CITY;
            setOtherCity(other);
            onChange({ city: other ? "" : city });
          }}
        />
      </div>
      {otherCity && (
        <Input
          label="City name (required)"
          value={values.city}
          onChange={(e) => text("city")(e.target.value)}
          error={errors.city}
          autoComplete="address-level2"
          maxLength={60}
        />
      )}
      {showAddress ? (
        <>
          <div className={styles.pair}>
            <Input label="Door no." value={values.doorNo} onChange={(e) => text("doorNo")(e.target.value)} error={errors.doorNo} maxLength={60} />
            <Input label="Building" value={values.building} onChange={(e) => text("building")(e.target.value)} error={errors.building} maxLength={120} />
          </div>
          <Input label="Street" value={values.street} onChange={(e) => text("street")(e.target.value)} error={errors.street} maxLength={120} />
          <div className={styles.pair} data-even>
            <Input label="Area" value={values.area} onChange={(e) => text("area")(e.target.value)} error={errors.area} maxLength={120} />
            <Input
              label="PIN code"
              value={values.pincode}
              onChange={(e) => text("pincode", (t) => digitsOnly(t, 6))(e.target.value)}
              onBlur={leaving("pincode")}
              error={errors.pincode}
              hint="6 digits"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={6}
            />
          </div>
        </>
      ) : (
        <div>
          <button type="button" className={styles.link} onClick={() => setFullAddress(true)}>
            Add the door number, street and PIN code (optional)
          </button>
          <p className={styles.faint}>You can add these later. You need them before customers can collect orders or a rider can come.</p>
        </div>
      )}

      {!contactOnly && <TextArea
        label="About (optional)"
        value={values.description}
        onChange={text("description")}
        error={errors.description}
        placeholder={detailHint ?? "What you offer, in a few lines"}
        max={DESCRIPTION_MAX}
      />}
    </>
  );
}
