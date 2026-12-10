export function cacheBelongsTo(cacheOwnerId: string, userId: string, isDevFallback: boolean): boolean {
  if (!userId) return false;
  if (cacheOwnerId === userId) return true;
  return isDevFallback;
}
