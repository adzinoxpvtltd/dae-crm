export type Role = "owner" | "admin" | "staff";
export type UserStatus = "active" | "inactive";

/** Safe user shape: never carries the password hash. */
export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

export interface UserRecord extends User {
  passwordHash: string;
  failedLogins: number;
  lockedUntil: string;
}

export interface Client {
  id: string;
  name: string;
  mobile: string;
  whatsapp: string;
  email: string;
  business: string;
  service: string;
  /** "one-time": pay totalAmount once. "monthly": pay monthlyAmount every month. */
  billingType: "one-time" | "monthly";
  totalAmount: number;
  monthlyAmount: number;
  /** ISO timestamp with +05:30 offset */
  setupAt: string;
  /** YYYY-MM-DD. For monthly clients this is the FIRST due date; later months repeat the same day. */
  dueDate: string;
  assignedTo: string;
  notes: string;
  /** lead: not billed yet. paused: no new months billed. closed: no months billed after closedOn. archived: hidden. */
  status: ClientStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  /** Monthly rate over time. A rate applies to every month due on or after its `from` date. */
  rateHistory: RateChange[];
  /** Periods with no billing. `to` is empty while the client is still paused. */
  pauses: PausePeriod[];
  /** Last billing day for a closed client (YYYY-MM-DD). */
  closedOn: string;
  /** Optional GST number of the client, printed on invoices. */
  gstin: string;
}

export type ClientStatus = "lead" | "active" | "paused" | "closed" | "archived";
export interface RateChange { from: string; amount: number }
export interface PausePeriod { from: string; to: string }

export interface Note {
  id: string;
  clientId: string;
  kind: "note" | "link";
  text: string;
  url: string;
  /** Next call / follow-up date (YYYY-MM-DD), empty if none */
  followUpOn: string;
  /** Note: follow-up finished. Link: removed. */
  done: boolean;
  createdBy: string;
  createdAt: string;
}

export type PaymentMethod = "UPI" | "Bank Transfer" | "Cash" | "Other";

export interface Payment {
  id: string;
  clientId: string;
  clientName: string;
  amount: number;
  method: PaymentMethod;
  upiId: string;
  upiName: string;
  /** ISO timestamp with +05:30 offset */
  paidAt: string;
  reference: string;
  notes: string;
  status: "valid" | "void";
  voidReason: string;
  voidedBy: string;
  idempotencyKey: string;
  recordedBy: string;
  createdAt: string;
  editedBy: string;
  editedAt: string;
  /** Issued once when the payment is recorded and never recomputed, e.g. INV-2026-0007. Empty on old rows until backfilled. */
  invoiceNo: string;
}

export type ReminderStatus = "Pending" | "Approved" | "Rejected" | "Sent" | "Cancelled";

export interface Reminder {
  id: string;
  clientId: string;
  clientName: string;
  mobile: string;
  dueDate: string;
  message: string;
  status: ReminderStatus;
  requestedBy: string;
  approvedBy: string;
  approvedAt: string;
  sentBy: string;
  sentAt: string;
  createdAt: string;
}

export interface AuditEntry {
  id: string;
  at: string;
  userId: string;
  userName: string;
  action: string;
  entity: string;
  entityId: string;
  detail: string;
}
