import type { HoursPreset } from "./types";

export function hoursLabel(preset: HoursPreset | null): string {
  switch (preset) {
    case "days":
      return "Days · 10am–6pm";
    case "evenings":
      return "Evenings · 5pm–12am";
    case "nights":
      return "Nights · 8pm–4am";
    case "manual":
      return "You tap On and Off";
    default:
      return "Hours not set";
  }
}

export function defaultAutoReply(preset: HoursPreset | null): string {
  if (preset === "manual") {
    return "I answer texts when I’m On. If you already wrote, you’re in the list.";
  }
  const window = hoursLabel(preset).split("·")[1]?.trim() ?? "my hours";
  return `I answer texts ${window}. If you already wrote, you’re in the list.`;
}

export function isQuietNow(preset: HoursPreset | null, now = new Date()): boolean {
  if (!preset || preset === "manual") return false;
  const h = now.getHours();
  if (preset === "days") return h < 10 || h >= 18;
  if (preset === "evenings") return h < 17;
  if (preset === "nights") return h >= 4 && h < 20;
  return false;
}

export function hoursSummary(preset: HoursPreset | null): string {
  switch (preset) {
    case "days":
      return "On 10am–6pm";
    case "evenings":
      return "On 5pm–12am";
    case "nights":
      return "On 8pm–4am";
    case "manual":
      return "On when you tap it";
    default:
      return "Hours not set";
  }
}
