"use client";
// Pieces that more than one log screen shows the same way: who did something,
// where it came from, the links between a row and the rows of the same API
// call, and the fields that describe a person or a device.
import Link from "next/link";
import { Field, Mono, Pill, Value } from "./log-ui";
import { countryName, formatAgo, formatExactTime, formatUtc, parseUserAgent } from "@/lib/log-format";

export const ROLE_LABELS = { admin: "Admin", host: "Host", user: "Guest" };

/** The admin page of a person, when there is one (admins have none). */
export function profileHref(actor) {
  if (!actor || !actor.id) return null;
  if (actor.role === "host") return `/dashboard/host-history/host-profile?hostId=${encodeURIComponent(actor.id)}`;
  if (actor.role === "user") return `/dashboard/booking-history/user-profile?userId=${encodeURIComponent(actor.id)}`;
  return null;
}

/** A log screen filtered to one text, over everything it keeps. */
export const logHref = (kind, text) => `/dashboard/logs/${kind}?q=${encodeURIComponent(text)}&period=all`;

const linkClass = "font-medium text-primaryGreen underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primaryGreen";
export function LogLink({ href, children }) {
  return (
    <Link href={href} className={linkClass}>
      {children}
    </Link>
  );
}

// --- table cells -------------------------------------------------------------------------------
export function WhoCell({ actor }) {
  if (!actor) return <span className="text-muted-foreground">—</span>;
  if (actor.kind === "system") return <Pill>Scheduled task</Pill>;
  if (actor.kind === "anonymous" || (!actor.id && !actor.name)) return <span className="text-sm text-muted-foreground">Not signed in</span>;
  const second = [ROLE_LABELS[actor.role] || null, actor.email || (actor.name ? null : actor.id)].filter(Boolean).join(" · ");
  return (
    <span className="block min-w-0">
      <span className="block break-words text-sm font-medium text-gray-900">{actor.name || "Unknown account"}</span>
      {second ? <span className="block break-all text-xs text-muted-foreground">{second}</span> : null}
    </span>
  );
}

export function WhereCell({ ip, country, internal }) {
  if (!ip && !country) return <span className="text-muted-foreground">—</span>;
  const second = [countryName(country) || null, internal ? "our own server" : null].filter(Boolean).join(" · ");
  return (
    <span className="block min-w-0">
      {ip ? <Mono className="break-all">{ip}</Mono> : null}
      {second ? <span className="block text-xs text-muted-foreground">{second}</span> : null}
    </span>
  );
}

// --- fields of the record view -----------------------------------------------------------------
/** Who: the name, role, e-mail and id of a person, with a link to their page. */
export function PersonFields({ actor }) {
  if (!actor) return null;
  if (actor.kind === "system") return <Field label="Who">A scheduled task (no person acted)</Field>;
  if (actor.kind === "anonymous" || (!actor.id && !actor.name)) return <Field label="Who">Not signed in</Field>;
  const href = profileHref(actor);
  return (
    <>
      <Field label="Name">{actor.name || "Unknown account (it may have been deleted)"}</Field>
      <Field label="Role">{ROLE_LABELS[actor.role] || actor.role || null}</Field>
      <Field label="Email">
        <Value copy label="email">
          {actor.email}
        </Value>
      </Field>
      <Field label="Account id">
        <Value mono copy label="account id">
          {actor.id}
        </Value>
      </Field>
      <Field label="Profile">{href ? <LogLink href={href}>Open {actor.role === "host" ? "the host" : "the guest"}&apos;s profile</LogLink> : null}</Field>
    </>
  );
}

/** How: the device, from a user agent, with the raw string under it. */
export function DeviceFields({ ua }) {
  const info = parseUserAgent(ua);
  return (
    <>
      <Field label="Device">{info && info.summary ? info.summary : null}</Field>
      <Field label="User agent">
        <Value mono copy label="user agent">
          {ua}
        </Value>
      </Field>
    </>
  );
}

/** When: the exact instant in IST and UTC, and how long ago. */
export function WhenFields({ at, label = "Time" }) {
  return (
    <>
      <Field label={label}>{formatExactTime(at)}</Field>
      <Field label="UTC">
        <Mono>{formatUtc(at)}</Mono>
      </Field>
      <Field label="Ago">{formatAgo(at)}</Field>
    </>
  );
}

/** Where: the address, the country and the proxy hop. */
export function AddressFields({ ip, internal, country, ray }) {
  return (
    <>
      <Field label="IP address">
        <Value mono copy label="IP address">
          {ip}
        </Value>
        {internal ? <span className="ml-1 text-xs text-muted-foreground">(one of our own servers or a health check)</span> : null}
      </Field>
      <Field label="Country">{countryName(country) ? `${countryName(country)} (${String(country).toUpperCase()})` : null}</Field>
      <Field label="Cloudflare ray">
        <Value mono copy label="Cloudflare ray">
          {ray}
        </Value>
      </Field>
    </>
  );
}
