/** Formats a size in KiB (1024 bytes), the unit of `df -k` and of unraid-api's disk sizes. */
export function humanSize(kib: number): string {
  if (kib < 1024) return `${Math.round(kib)} KiB`;
  const mib = kib / 1024;
  if (mib < 1024) return `${mib.toFixed(1)} MiB`;
  const gib = mib / 1024;
  if (gib < 1024) return `${gib.toFixed(1)} GiB`;
  const tib = gib / 1024;
  return `${tib.toFixed(2)} TiB`;
}

/** Formats a size in KB (1000 bytes), the unit unraid-api converts share sizes and array capacity to. */
export function humanSizeFromKB(kb: number): string {
  return humanSize((kb * 1000) / 1024);
}
