/**
 * DEFAULT wording for the terms printed on every receipt and invoice. The owner can change all of it
 * in the app (Settings page); these are used until something is saved there.
 * The numbers below (2 working days, 3 days late, 7 days notice, support hours) are sensible
 * defaults, not legal advice.
 */

export const REFUND_POLICY = "All payments are non-refundable.";

/** What happens in one billing month. The month starts on the payment date. */
export const TIMELINE: { when: string; work: string }[] = [
  { when: "Day 1 to 2", work: "Payment confirmed. Onboarding call. You share ad account access, logo, offer details and creatives." },
  { when: "Day 3 to 5", work: "Account and competitor audit. Strategy, audience and campaign plan sent to you for approval." },
  { when: "Day 5 to 7", work: "Ad creatives and copy prepared. Campaigns go live after your approval." },
  { when: "Day 8 to 25", work: "Daily monitoring and optimisation. Weekly progress update on WhatsApp or email." },
  { when: "Day 26 to 30", work: "Monthly performance report and plan for next month. Next payment falls due on the same date." },
];

/** What the client can expect once they have paid. */
export const AFTER_PAYMENT: string[] = [
  "You receive this receipt and invoice. Please keep it for your records.",
  "Work starts within 2 working days of payment, once we have the access and material we need from you.",
  "You get regular updates and one performance report every month. Support is available Monday to Saturday, 10 AM to 7 PM IST.",
  "Your next payment is due on the same date every month. Please pay on time so the work continues without a break.",
];

/** Terms other than the refund policy (which is always printed first). */
export const EXTRA_TERMS: string[] = [
  "Ad budget (Meta, Google and other platform spend) is not part of our fee. You pay it directly to the platform.",
  "We work to get the best results, but we do not guarantee a fixed number of leads, sales or return on ad spend. Results depend on budget, offer, market and creatives.",
  "Timelines depend on you sharing access, content and approvals on time. Delays from your side move the timeline.",
  "If a payment is more than 3 days late, work may be paused until it is received.",
  "To stop the service, tell us at least 7 days before the next due date. The fee for the current month is not refundable.",
  "Work outside the agreed scope is quoted separately before we start.",
  "Your ad accounts, pages and data stay yours. We keep your business information confidential.",
];

export const TERMS: string[] = [`Refund policy: ${REFUND_POLICY}`, ...EXTRA_TERMS];
