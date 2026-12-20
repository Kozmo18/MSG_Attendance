/** Card or employee code from a scanned or typed value. Accepts a plain code, or a URL that ends in the code or has ?code= / ?id=. */
export function toCode(raw: string): string {
  let v = raw.trim();
  if (/^https?:\/\//i.test(v)) {
    try {
      const u = new URL(v);
      v = u.searchParams.get("code") ?? u.searchParams.get("id") ?? u.pathname.split("/").filter(Boolean).pop() ?? v;
    } catch { /* keep as typed */ }
  }
  try { v = decodeURIComponent(v); } catch { /* keep as typed */ }
  return v.trim().toUpperCase();
}
