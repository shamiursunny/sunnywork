import type { Schedule } from "./types";

export function isScheduleDue(schedule: Schedule, lastScheduledAt: string | undefined, now: Date = new Date()): boolean {
  if (schedule.type === "on-demand") return false;
  const last = lastScheduledAt ? new Date(lastScheduledAt).getTime() : 0;
  if (!last) return false;
  if (schedule.type === "interval") {
    const minutes = Math.max(1, Number(schedule.minutes) || 15);
    return now.getTime() - last >= minutes * 60_000;
  }
  const hour = Math.min(23, Math.max(0, Math.floor(Number(schedule.hour)) || 0));
  const sameDay = new Date(last).toDateString() === now.toDateString();
  if (schedule.type === "daily") {
    return now.getHours() === hour && !sameDay;
  }
  const weekday = Math.min(6, Math.max(0, Math.floor(Number(schedule.weekday)) || 0));
  return now.getDay() === weekday && now.getHours() === hour && !sameDay;
}
