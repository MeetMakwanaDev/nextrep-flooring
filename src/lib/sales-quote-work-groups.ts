function cleanQuoteWorkGroupValue(value: string | null | undefined) {
  return (value || "").trim();
}

export function createQuoteWorkGroupId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    const value = char === "x" ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

export function isQuoteWorkGroupUuid(value: string | null | undefined) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    cleanQuoteWorkGroupValue(value)
  );
}

export function omitQuoteWorkGroupId<T extends { quote_work_group_id?: string | null }>(payload: T) {
  const { quote_work_group_id: _quoteWorkGroupId, ...rest } = payload;
  void _quoteWorkGroupId;
  return rest;
}
