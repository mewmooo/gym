export type ScannerUploadMode = 'signed' | 'multipart';

/**
 * Public upload contract for the scanner. The storage driver is an internal
 * detail; clients only need to know whether to use a signed direct upload or
 * the legacy multipart endpoint.
 */
export function uploadModeFor(driver: string): ScannerUploadMode {
  return driver === 'supabase' ? 'signed' : 'multipart';
}
