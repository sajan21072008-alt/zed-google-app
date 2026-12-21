import { useMutation } from "@tanstack/react-query";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { CheckCircle2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { contactSchema } from "@/lib/contact";
import { db } from "@/lib/firebase";
import { handleFirestoreError, OperationType } from "@/lib/firestore-errors";

interface ListingRequestFormProps {
  idPrefix?: string;
  messageLabel?: string;
  messagePlaceholder?: string;
  submitLabel?: string;
  successTitle?: string;
  resetLabel?: string;
}

const SUBMIT_COOLDOWN_MS = 30_000;
const LAST_SUBMIT_KEY = "zed_last_listing_request_at";

export function ListingRequestForm({
  idPrefix = "listing",
  messageLabel = "Product name, link or note",
  messagePlaceholder = "Share the product name, Amazon/Flipkart/Meesho link, or category you want us to list…",
  submitLabel = "Request listing",
  successTitle = "Thanks, your request has been sent.",
  resetLabel = "Send another request",
}: ListingRequestFormProps) {
  const [values, setValues] = useState({ name: "", email: "", message: "", trap: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);

  const mutation = useMutation({
    mutationFn: async (data: { name: string; email: string; message: string; trap?: string }) => {
      if (data.trap) return { ok: true };
      try {
        await addDoc(collection(db, "contact_messages"), {
          name: data.name,
          email: data.email,
          message: data.message,
          created_at: serverTimestamp(),
        });
        try {
          window.sessionStorage.setItem(LAST_SUBMIT_KEY, String(Date.now()));
        } catch {
          // Ignore storage errors.
        }
        return { ok: true };
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, "contact_messages");
      }
    },
    onSuccess: (result) => {
      if (result.ok) {
        setSent(true);
      } else {
        toast.error("Your request wasn't sent. Please try again.");
      }
    },
    onError: () => toast.error("Your request wasn't sent. Please try again."),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (mutation.isPending) return;
    try {
      const last = Number(window.sessionStorage.getItem(LAST_SUBMIT_KEY) ?? "0");
      if (Number.isFinite(last) && last > 0 && Date.now() - last < SUBMIT_COOLDOWN_MS) {
        const waitSec = Math.ceil((SUBMIT_COOLDOWN_MS - (Date.now() - last)) / 1000);
        toast.error(`Please wait ${waitSec}s before sending another request.`);
        return;
      }
    } catch {
      // Continue when storage is unavailable.
    }
    const parsed = contactSchema.safeParse(values);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "");
        if (key && !next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    mutation.mutate(parsed.data);
  }

  if (sent) {
    return (
      <div
        className="mt-6 flex items-start gap-3 rounded-3xl border bg-card p-6 shadow-card"
        role="status"
      >
        <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
        <div>
          <p className="font-semibold">{successTitle}</p>
          <button
            type="button"
            className="mt-1 text-sm font-medium text-primary hover:underline"
            onClick={() => {
              setValues({ name: "", email: "", message: "", trap: "" });
              setSent(false);
            }}
          >
            {resetLabel}
          </button>
        </div>
      </div>
    );
  }

  const nameId = `${idPrefix}-name`;
  const emailId = `${idPrefix}-email`;
  const messageId = `${idPrefix}-message`;
  const trapId = `${idPrefix}-website`;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="mt-6 space-y-4 rounded-3xl border bg-card p-6 shadow-card sm:p-8"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={nameId}>Name</Label>
          <Input
            id={nameId}
            value={values.name}
            maxLength={100}
            autoComplete="name"
            placeholder="Your name"
            aria-invalid={Boolean(errors["name"])}
            onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
          />
          {errors["name"] ? <p className="text-sm text-destructive">{errors["name"]}</p> : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={emailId}>Email</Label>
          <Input
            id={emailId}
            type="email"
            value={values.email}
            maxLength={255}
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={Boolean(errors["email"])}
            onChange={(e) => setValues((v) => ({ ...v, email: e.target.value }))}
          />
          {errors["email"] ? <p className="text-sm text-destructive">{errors["email"]}</p> : null}
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={messageId}>{messageLabel}</Label>
        <Textarea
          id={messageId}
          rows={4}
          value={values.message}
          maxLength={2000}
          placeholder={messagePlaceholder}
          aria-invalid={Boolean(errors["message"])}
          onChange={(e) => setValues((v) => ({ ...v, message: e.target.value }))}
        />
        {errors["message"] ? <p className="text-sm text-destructive">{errors["message"]}</p> : null}
      </div>
      {/* Hidden honeypot field left blank by people. */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor={trapId}>Website</label>
        <input
          id={trapId}
          tabIndex={-1}
          autoComplete="off"
          value={values.trap}
          onChange={(e) => setValues((v) => ({ ...v, trap: e.target.value }))}
        />
      </div>
      <Button
        type="submit"
        size="lg"
        disabled={mutation.isPending}
        className="rounded-full bg-brand-gradient text-on-brand shadow-glow hover:brightness-110"
      >
        {mutation.isPending ? "Sending…" : submitLabel}
      </Button>
    </form>
  );
}
