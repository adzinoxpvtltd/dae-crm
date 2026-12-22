/** Column headers for every tab in the Google Sheet (row 1). Order matters. */
export const TABS = {
  Users: [
    "id", "name", "email", "passwordHash", "role", "status",
    "failedLogins", "lockedUntil", "createdAt", "updatedAt",
  ],
  Clients: [
    "id", "name", "mobile", "whatsapp", "email", "business", "service",
    "totalAmount", "setupAt", "dueDate", "assignedTo", "notes", "status",
    "createdBy", "createdAt", "updatedAt", "billingType", "monthlyAmount",
    "rateHistory", "pauses", "closedOn", "gstin",
  ],
  Payments: [
    "id", "clientId", "clientName", "amount", "method", "upiId", "upiName",
    "paidAt", "reference", "notes", "status", "voidReason", "voidedBy",
    "idempotencyKey", "recordedBy", "createdAt", "editedBy", "editedAt", "invoiceNo",
  ],
  Reminders: [
    "id", "clientId", "clientName", "mobile", "dueDate", "message", "status",
    "requestedBy", "approvedBy", "approvedAt", "sentBy", "sentAt", "createdAt",
  ],
  AuditLog: ["id", "at", "userId", "userName", "action", "entity", "entityId", "detail"],
  Notes: ["id", "clientId", "kind", "text", "url", "followUpOn", "done", "createdBy", "createdAt"],
  Settings: ["key", "value", "updatedBy", "updatedAt"],
} as const;

export type TabName = keyof typeof TABS;
