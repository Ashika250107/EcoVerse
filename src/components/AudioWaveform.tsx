import { useEffect, useRef } from "react";

interface AudioWaveformProps {
  file: File | null;
  dimmed?: boolean;
}

/** Decode an uploaded audio file and draw a compact amplitude waveform. */
export function AudioWaveform({ file, dimmed = false }: AudioWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !file) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let cancelled = false;
    const drawFallback = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      const bars = 64;
      const step = w / bars;
      ctx.fillStyle = dimmed ? "rgba(157, 181, 168, 0.25)" : "rgba(224, 201, 138, 0.65)";
      for (let i = 0; i < bars; i++) {
        const amp = 0.2 + 0.65 * Math.abs(Math.sin(i * 0.43) * Math.cos(i * 0.17));
        const bh = Math.max(4, amp * (h - 10));
        ctx.fillRect(i * step + 1, (h - bh) / 2, Math.max(2, step - 2), bh);
      }
    };

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      drawFallback();
      return;
    }

    let audioCtx: AudioContext | null = null;
    file
      .arrayBuffer()
      .then((buf) => {
        if (cancelled) return null;
        audioCtx = new AudioCtx();
        return audioCtx.decodeAudioData(buf.slice(0));
      })
      .then((decoded) => {
        if (cancelled || !decoded) return;
        const raw = decoded.getChannelData(0);
        const w = canvas.width;
        const h = canvas.height;
        const bars = 72;
        const block = Math.max(1, Math.floor(raw.length / bars));
        const step = w / bars;

        ctx.clearRect(0, 0, w, h);
        for (let i = 0; i < bars; i++) {
          let peak = 0;
          const start = i * block;
          for (let j = 0; j < block; j++) {
            const v = Math.abs(raw[start + j] || 0);
            if (v > peak) peak = v;
          }
          const bh = Math.max(4, Math.min(1, peak * 1.25) * (h - 10));
          ctx.fillStyle = dimmed
            ? "rgba(157, 181, 168, 0.28)"
            : i % 3 === 0
            ? "#e0c98a"
            : "#4c9f70";
          ctx.fillRect(i * step + 1, (h - bh) / 2, Math.max(2, step - 2), bh);
        }
      })
      .catch(() => {
        if (!cancelled) drawFallback();
      })
      .finally(() => {
        if (audioCtx && audioCtx.state !== "closed") {
          audioCtx.close().catch(() => {});
        }
      });

    return () => {
      cancelled = true;
    };
  }, [file, dimmed]);

  return (
    <canvas
      ref={canvasRef}
      width={420}
      height={52}
      aria-label="Audio waveform preview"
      className="h-12 w-full rounded-md bg-[#0b1b17] px-1"
    />
  );
}
