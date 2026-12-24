/** Compute a genuine Mel-like spectrogram PNG from an uploaded audio File using Web Audio API. */
export async function generateRealSpectrogramDataUrl(
  file: File
): Promise<string | undefined> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return undefined;
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return undefined;

  let audioCtx: AudioContext | null = null;
  try {
    const arrayBuf = await file.arrayBuffer();
    audioCtx = new AudioCtx();
    const decoded = await audioCtx.decodeAudioData(arrayBuf.slice(0));
    const samples = decoded.getChannelData(0);
    const sampleRate = decoded.sampleRate;
    const duration = decoded.duration;

    const width = 760;
    const height = 240;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    ctx.fillStyle = "#0b1b17";
    ctx.fillRect(0, 0, width, height);

    const timeCols = 190;
    const freqBins = 48;
    const dftSize = 128; // Lightweight real DFT across Hann-windowed frames
    const hann = new Float32Array(dftSize);
    for (let n = 0; n < dftSize; n++) {
      hann[n] = 0.5 * (1 - Math.cos((2 * Math.PI * n) / (dftSize - 1)));
    }

    const magnitudes = new Float32Array(timeCols * freqBins);
    let maxMag = 1e-6;
    const hop = Math.max(1, Math.floor((samples.length - dftSize) / timeCols));

    for (let t = 0; t < timeCols; t++) {
      const start = Math.min(samples.length - dftSize, t * hop);
      if (start < 0) break;
      for (let k = 0; k < freqBins; k++) {
        // Log-spaced frequency bins for perceptual Mel-like spacing
        const binFreq = Math.min(
          dftSize / 2 - 1,
          1 + Math.pow(k / freqBins, 1.55) * (dftSize / 2 - 2)
        );
        const omega = (2 * Math.PI * binFreq) / dftSize;
        let re = 0;
        let im = 0;
        for (let n = 0; n < dftSize; n++) {
          const s = samples[start + n] * hann[n];
          re += s * Math.cos(omega * n);
          im -= s * Math.sin(omega * n);
        }
        const mag = Math.log1p(Math.sqrt(re * re + im * im) * 1.6);
        magnitudes[t * freqBins + k] = mag;
        if (mag > maxMag) maxMag = mag;
      }
    }

    const colW = width / timeCols;
    const rowH = height / freqBins;
    for (let t = 0; t < timeCols; t++) {
      for (let k = 0; k < freqBins; k++) {
        const v = Math.min(1, magnitudes[t * freqBins + k] / maxMag);
        let r = 11;
        let g = 27;
        let b = 23;
        if (v < 0.35) {
          const u = v / 0.35;
          r = Math.round(11 + u * 24);
          g = Math.round(27 + u * 56);
          b = Math.round(23 + u * 46);
        } else if (v < 0.72) {
          const u = (v - 0.35) / 0.37;
          r = Math.round(35 + u * 145);
          g = Math.round(83 + u * 90);
          b = Math.round(69 + u * 16);
        } else {
          const u = (v - 0.72) / 0.28;
          r = Math.round(180 + u * 66);
          g = Math.round(173 + u * 62);
          b = Math.round(85 + u * 112);
        }
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        const y = height - (k + 1) * rowH;
        ctx.fillRect(t * colW, y, Math.ceil(colW), Math.ceil(rowH));
      }
    }

    // Frequency and time axis overlays
    const nyquistKHz = Math.round(sampleRate / 2000);
    ctx.strokeStyle = "rgba(242, 233, 207, 0.14)";
    ctx.lineWidth = 1;
    ctx.font = "11px 'JetBrains Mono', monospace";
    ctx.fillStyle = "rgba(242, 233, 207, 0.74)";

    [0.9, 0.55, 0.28, 0.1].forEach((ratio) => {
      const yy = Math.round(height * (1 - ratio));
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.lineTo(width, yy);
      ctx.stroke();
      const kHz = Math.max(0.5, nyquistKHz * Math.pow(ratio, 1.55)).toFixed(1);
      ctx.fillText(`${kHz} kHz`, 10, Math.max(14, yy - 4));
    });

    for (let i = 0; i <= 4; i++) {
      const sec = ((duration * i) / 4).toFixed(1);
      const xx = 62 + i * 166;
      ctx.fillText(`${sec}s`, xx, height - 8);
    }

    return canvas.toDataURL("image/png");
  } catch {
    return undefined;
  } finally {
    if (audioCtx && audioCtx.state !== "closed") {
      audioCtx.close().catch(() => {});
    }
  }
}
