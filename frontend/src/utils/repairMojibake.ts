export function repairMojibake(value?: string) {
  if (!value) return value;

  try {
    const repaired = decodeURIComponent(escape(value));
    return repaired === value ? value : repaired;
  } catch {
    return value;
  }
}

export function repairMojibakeDeep<T>(value: T): T {
  if (typeof value === "string") {
    return repairMojibake(value) as T;
  }

  if (Array.isArray(value)) {
    return value.map((item) => repairMojibakeDeep(item)) as T;
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, entry]) => [key, repairMojibakeDeep(entry)]),
    ) as T;
  }

  return value;
}
