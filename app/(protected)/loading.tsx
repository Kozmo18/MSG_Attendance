import { T } from "@/components/lang";

export default function Loading() {
  return <p role="status" className="animate-pulse p-8 text-center text-sm text-slate-500"><T>Loading…</T></p>;
}
