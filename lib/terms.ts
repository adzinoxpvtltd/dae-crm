/**
 * DEFAULT wording for the terms printed on every receipt and invoice. The owner can change all of it
 * in the app (Settings page); these are used until something is saved there.
 * The numbers below (2 working days, 3 days late, 7 days notice, support hours) are sensible
 * defaults, not legal advice.
 */

export const REFUND_POLICY = "All payments are non-refundable.";

/** What happens in one month of the course plan. The month starts on the payment date. */
export const TIMELINE: { when: string; work: string }[] = [
  { when: "Day 1 to 2", work: "Payment confirmed. Your course access and joining details are shared with you." },
  { when: "Day 3 to 7", work: "Start of the month's lessons: Meta Ads basics, account setup and study material." },
  { when: "Day 8 to 20", work: "Lessons and practical work on campaigns, audiences and ad creatives." },
  { when: "Day 21 to 28", work: "Practice, review of your work and doubt clearing." },
  { when: "Day 29 to 30", work: "Month wrap-up. The next payment of your monthly plan falls due on the same date." },
];

/** What the student can expect once they have paid. */
export const AFTER_PAYMENT: string[] = [
  "You receive this receipt and invoice. Please keep it for your records.",
  "Course access starts within 2 working days of payment.",
  "Doubt support is available Monday to Saturday, 10 AM to 7 PM IST.",
  "Your next payment is due on the same date every month. Please pay on time so your course access continues without a break.",
];

/** Terms other than the refund policy (which is always printed first). */
export const EXTRA_TERMS: string[] = [
  "This fee is for the Meta Ads Course. It does not include running or managing advertisements for you.",
  "Any ad budget you spend while practising is paid by you directly to Meta and is not part of the course fee.",
  "We do not guarantee any job, income, leads or sales from this course. Results depend on your own practice and effort.",
  "Please attend the lessons and complete the practice work on time to get the full benefit of the course.",
  "If a payment is more than 3 days late, course access may be paused until it is received.",
  "To stop the monthly plan, tell us at least 7 days before the next due date. The fee for the current month is not refundable.",
  "Course material is for your personal use only. Do not copy, share or resell it.",
  "Your ad accounts and data stay yours. We keep your personal information confidential.",
];

export const TERMS: string[] = [`Refund policy: ${REFUND_POLICY}`, ...EXTRA_TERMS];
