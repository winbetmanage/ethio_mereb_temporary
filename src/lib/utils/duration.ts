/** Whole days from 48 hours up ("7 days"); hours for everything else ("36 hours"). */
function parts(hours: number): { value: number; unit: "day" | "hour" } {
  return hours >= 48 && hours % 24 === 0 ? { value: hours / 24, unit: "day" } : { value: hours, unit: "hour" };
}

export function formatDuration(hours: number): string {
  const { value, unit } = parts(hours);
  return `${value} ${unit}${value === 1 ? "" : "s"}`;
}

export function formatDurationAdjective(hours: number): string {
  const { value, unit } = parts(hours);
  return `${value}-${unit}`;
}
