"use client";

import { useEffect, useRef, useState } from "react";
import { CameraOff, X } from "lucide-react";
import { btnGhost } from "@/components/ui";

function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    osc.frequency.value = 880;
    osc.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
    osc.onended = () => ctx.close();
    navigator.vibrate?.(60);
  } catch { /* sound is optional */ }
}

/**
 * Camera QR reader. Uses the browser's BarcodeDetector when present, otherwise jsQR.
 * A card held in front of the camera is read once; it must leave the view before it can be read again,
 * so one card never toggles IN then OUT by accident.
 */
export function QrScanner({ onScan, onClose }: { onScan: (text: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    const last = { text: "", seenAt: 0, acceptedAt: 0 };

    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) { setError("The camera is not available here. Open the app over HTTPS (or on localhost)."); return; }
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        setReady(true);

        const Detector = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
        const detector = Detector ? new Detector({ formats: ["qr_code"] }) : null;
        const jsQR = detector ? null : (await import("jsqr")).default;
        const canvas = canvasRef.current!;
        const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        let lastTick = 0;

        const tick = async (t: number) => {
          if (stopped) return;
          if (t - lastTick > 120 && video.readyState >= 2) {
            lastTick = t;
            let text: string | null = null;
            try {
              if (detector) {
                text = (await detector.detect(video))[0]?.rawValue ?? null;
              } else if (jsQR) {
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                ctx.drawImage(video, 0, 0);
                const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
                text = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" })?.data ?? null;
              }
            } catch { /* a bad frame is ignored */ }

            if (text) {
              const now = Date.now();
              const sameCard = text === last.text;
              const wasHeldInView = sameCard && now - last.seenAt < 2500;
              last.seenAt = now;
              if (!wasHeldInView && (!sameCard || now - last.acceptedAt > 6000)) {
                last.text = text;
                last.acceptedAt = now;
                beep();
                onScanRef.current(text);
              }
            }
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch (e) {
        const name = (e as DOMException).name;
        setError(name === "NotAllowedError" ? "Camera permission was denied. Allow camera access for this site in the browser settings, then try again."
          : name === "NotFoundError" ? "No camera was found on this device." : "The camera could not be started.");
      }
    }
    start();
    return () => { stopped = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((tr) => tr.stop()); };
  }, []);

  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
      <div className="relative aspect-video">
        {error ? (
          <div role="alert" className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-white"><CameraOff size={28} />{error}</div>
        ) : (
          <>
            <video ref={videoRef} muted playsInline className="h-full w-full object-cover" aria-label="Camera view" />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-2/3 aspect-square rounded-2xl border-4 border-white/80" />
            </div>
            {!ready && <p className="absolute inset-0 flex items-center justify-center text-sm text-white">Starting camera…</p>}
          </>
        )}
        <canvas ref={canvasRef} className="hidden" />
      </div>
      <div className="flex items-center justify-between bg-white px-4 py-2">
        <p className="text-xs text-slate-500">Hold the QR code inside the square. Each card is read once.</p>
        <button type="button" className={btnGhost} onClick={onClose}><X size={14} />Close camera</button>
      </div>
    </div>
  );
}
