"use client";
import { AnimatePresence, motion } from "motion/react";
import { useId, useState } from "react";
import { enquirySchema, INQUIRY_TYPES, type InquiryType } from "@/lib/enquiry";
import MagneticButton from "@/components/ui/MagneticButton";

type Status =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "success"; stored: boolean; notification: string }
  | { kind: "error"; message: string; offline?: boolean };
type Fields = "name" | "email" | "phone" | "type" | "property" | "message" | "consent";
type Option = { slug: string; label: string; demo: boolean };

export default function EnquiryForm({
  initialType,
  initialProperty,
  service,
  plot,
  properties,
  rentals,
  whatsapp,
  phone,
  email,
}: {
  initialType?: InquiryType;
  initialProperty?: string;
  service?: string;
  plot?: string;
  properties: Option[];
  rentals: Option[];
  whatsapp: string;
  phone: string;
  email: string;
}) {
  const uid = useId();
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({});
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const defaultMessage = plot
    ? `I'm interested in plot ${plot}.`
    : service
      ? `I'm interested in your ${service.replace(/-/g, " ")} service.`
      : "";

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const data = {
      name: String(fd.get("name") ?? ""),
      email: String(fd.get("email") ?? ""),
      phone: String(fd.get("phone") ?? ""),
      type: String(fd.get("type") ?? ""),
      property: String(fd.get("property") ?? "") + (plot ? ` · plot ${plot}` : ""),
      message: String(fd.get("message") ?? ""),
      consent: fd.get("consent") === "on",
      company: String(fd.get("company") ?? ""),
    };
    const parsed = enquirySchema.safeParse(data);
    if (!parsed.success) {
      const fe: Partial<Record<Fields, string>> = {};
      parsed.error.issues.forEach((i) => {
        const k = i.path[0] as Fields;
        if (!fe[k]) fe[k] = i.message;
      });
      setErrors(fe);
      form.querySelector<HTMLElement>(`[name="${Object.keys(fe)[0]}"]`)?.focus();
      return;
    }
    setErrors({});
    setStatus({ kind: "sending" });
    try {
      const res = await fetch("/api/enquiry", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...data, sourcePath: window.location.pathname + window.location.search }) });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; code?: string; stored?: boolean; notification?: string; fieldErrors?: Record<string, string> };
      if (res.ok && json.ok) {
        setStatus({ kind: "success", stored: !!json.stored, notification: json.notification ?? "" });
        form.reset();
        return;
      }
      if (json.fieldErrors) setErrors(json.fieldErrors as Partial<Record<Fields, string>>);
      setStatus({ kind: "error", message: json.message ?? "Something went wrong. Please try again.", offline: json.code === "not_configured" });
    } catch {
      setStatus({ kind: "error", message: "Network error — please check your connection and try again." });
    }
  };

  const err = (k: Fields) =>
    errors[k] ? (
      <p id={`${uid}-${k}-err`} className="mt-2 text-xs text-[#d89a8b]" role="alert">
        {errors[k]}
      </p>
    ) : null;
  const a11y = (k: Fields) => ({ "aria-invalid": !!errors[k] || undefined, "aria-describedby": errors[k] ? `${uid}-${k}-err` : undefined });

  if (status.kind === "success") {
    return (
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="border hairline p-8 md:p-10" role="status">
        <p className="t-label text-gold">Enquiry received</p>
        <p className="t-sub mt-4">Thank you. Our team will be in touch shortly.</p>
        <p className="mt-4 text-xs text-mist">
          {status.stored ? "Your enquiry has been recorded securely." : "Your enquiry has been sent."}
          {status.stored && status.notification === "sent" && " Our team has been notified by email."}
        </p>
        <button onClick={() => setStatus({ kind: "idle" })} className="t-label mt-8 text-mist underline-offset-4 hover:text-bone hover:underline">
          Send another enquiry
        </button>
      </motion.div>
    );
  }

  const input = "field text-[16px] md:text-base"; // 16px avoids iOS zoom-on-focus
  return (
    <form onSubmit={onSubmit} noValidate className="grid grid-cols-1 gap-x-10 gap-y-7 md:grid-cols-2 md:gap-y-8" aria-describedby={`${uid}-note`}>
      <div>
        <label htmlFor={`${uid}-name`} className="t-label text-mist">Full name *</label>
        <input id={`${uid}-name`} name="name" autoComplete="name" className={input} {...a11y("name")} />
        {err("name")}
      </div>
      <div>
        <label htmlFor={`${uid}-email`} className="t-label text-mist">Email address *</label>
        <input id={`${uid}-email`} name="email" type="email" autoComplete="email" inputMode="email" className={input} {...a11y("email")} />
        {err("email")}
      </div>
      <div>
        <label htmlFor={`${uid}-phone`} className="t-label text-mist">Phone number *</label>
        <input id={`${uid}-phone`} name="phone" type="tel" autoComplete="tel" inputMode="tel" placeholder="+92 …" className={input} {...a11y("phone")} />
        {err("phone")}
      </div>
      <div>
        <label htmlFor={`${uid}-type`} className="t-label text-mist">Inquiry type *</label>
        <select id={`${uid}-type`} name="type" defaultValue={initialType ?? ""} className={input} {...a11y("type")}>
          <option value="" disabled>Select…</option>
          {INQUIRY_TYPES.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
        {err("type")}
      </div>
      <div className="md:col-span-2">
        <label htmlFor={`${uid}-property`} className="t-label text-mist">Property interest{plot ? ` · plot ${plot}` : ""}</label>
        <select id={`${uid}-property`} name="property" defaultValue={initialProperty ?? ""} className={input} {...a11y("property")}>
          <option value="">Not specific / general</option>
          {properties.length > 0 && (
            <optgroup label={`For sale${properties.every((p) => p.demo) ? " (demonstration listings)" : ""}`}>
              {properties.map((p) => (
                <option key={p.slug} value={p.slug}>{p.label}{p.demo ? " · demo" : ""}</option>
              ))}
            </optgroup>
          )}
          {rentals.length > 0 && (
            <optgroup label={`For rent${rentals.every((p) => p.demo) ? " (demonstration listings)" : ""}`}>
              {rentals.map((r) => (
                <option key={r.slug} value={r.slug}>{r.label}{r.demo ? " · demo" : ""}</option>
              ))}
            </optgroup>
          )}
        </select>
      </div>
      <div className="md:col-span-2">
        <label htmlFor={`${uid}-message`} className="t-label text-mist">Message *</label>
        <textarea id={`${uid}-message`} name="message" rows={5} defaultValue={defaultMessage} className={`${input} resize-none`} {...a11y("message")} />
        {err("message")}
      </div>
      <div className="hidden" aria-hidden>
        <label>
          Company <input name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="md:col-span-2">
        <label className="flex min-h-11 items-start gap-3 text-sm text-mist">
          <input type="checkbox" name="consent" className="mt-1 h-5 w-5 shrink-0 accent-[#B9A17C]" {...a11y("consent")} />
          I agree that Gharo Properties may contact me about this enquiry.
        </label>
        {err("consent")}
      </div>
      <div className="flex flex-col gap-5 md:col-span-2 md:flex-row md:items-center md:justify-between">
        <p id={`${uid}-note`} className="text-xs text-mist">* Required. We use your details only to respond to this enquiry.</p>
        <MagneticButton type="submit" size="lg" disabled={status.kind === "sending"} className="w-full sm:w-auto [&>*]:w-full">
          {status.kind === "sending" ? "Sending…" : "Submit enquiry"}
        </MagneticButton>
      </div>
      <AnimatePresence>
        {status.kind === "error" && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} role="alert" className="border border-[#d89a8b]/40 bg-[#d89a8b]/5 p-5 text-sm md:col-span-2">
            <p className="text-bone">{status.message}</p>
            {status.offline && (
              <div className="mt-4 flex flex-wrap gap-4 text-mist">
                <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="text-gold underline underline-offset-4">WhatsApp us</a>
                <a href={`tel:${phone.replace(/[^+0-9]/g, "")}`} className="underline underline-offset-4 hover:text-bone">{phone}</a>
                <a href={`mailto:${email}`} className="underline underline-offset-4 hover:text-bone">{email}</a>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}
