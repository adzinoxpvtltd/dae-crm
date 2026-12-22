"use client";

import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { whatsappUrl } from "@/lib/utils";

/**
 * Lets the user edit an approved message, opens WhatsApp click-to-chat in a new tab
 * and then records the send manually. Nothing is ever sent automatically.
 */
export function WhatsAppSender({
  mobile,
  initialMessage,
  markSent,
  reminderId,
}: {
  mobile: string;
  initialMessage: string;
  markSent: (fd: FormData) => Promise<void>;
  reminderId: string;
}) {
  const [message, setMessage] = useState(initialMessage);
  const url = whatsappUrl(mobile, message);

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="msg" className="label">Message (editable before opening WhatsApp)</label>
        <textarea
          id="msg"
          rows={8}
          maxLength={1000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="input"
        />
      </div>
      {!url && <p role="alert" className="text-sm text-bad">This client's mobile number is not valid for WhatsApp.</p>}
      <div className="flex flex-wrap gap-3">
        {url ? (
          <a href={url} target="_blank" rel="noopener noreferrer" className="btn-primary max-sm:min-h-11 max-sm:w-full">
            <MessageCircle className="size-4" aria-hidden /> Open WhatsApp
          </a>
        ) : (
          <span className="btn-ghost cursor-not-allowed opacity-50 max-sm:min-h-11 max-sm:w-full">Open WhatsApp</span>
        )}
        <form
          action={markSent}
          className="max-sm:w-full"
          onSubmit={(e) => { if (!window.confirm("Mark as sent? Do this only after you pressed Send in WhatsApp.")) e.preventDefault(); }}
        >
          <input type="hidden" name="id" value={reminderId} />
          <input type="hidden" name="message" value={message} />
          <button type="submit" className="btn-ghost max-sm:min-h-11 max-sm:w-full">I sent it, mark as Sent</button>
        </form>
      </div>
      <p className="text-xs text-muted">
        WhatsApp opens with the message prefilled. You must press Send there yourself.
      </p>
    </div>
  );
}
