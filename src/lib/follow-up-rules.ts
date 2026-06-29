export const FOLLOW_UP_RULES = {
  leadNoNextStepDays: 2,
  quoteOutDays: 3,
  approvedQuoteHandoffDays: 1,
  closeoutNoContactAttempts: 1,
  snoozeDays: 2,
} as const;

export const FOLLOW_UP_REASON_TEXT = {
  lead: "No next step scheduled.",
  quote: "Quote follow-up due.",
  handoff: "Approved quote needs job.",
  closeout: "Closeout follow-up due.",
} as const;
