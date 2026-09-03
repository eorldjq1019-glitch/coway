import { useEffect, useRef } from "react";

interface AudioWaveformProps {
  isSpeaking: boolean;
  isListening: boolean;
}

export function AudioWaveformVisualizer({ isSpeaking, isListening }: AudioWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    let phase = 0;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const width = canvas.width;
      const height = canvas.height;
      const centerY = height / 2;

      const active = isSpeaking || isListening;
      const amplitude = isSpeaking ? 22 : isListening ? 14 : 3;
      const waveColor = isSpeaking ? "#34d399" : isListening ? "#6ee7b7" : "rgba(52, 211, 153, 0.25)";

      ctx.beginPath();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = waveColor;
      ctx.shadowBlur = active ? 10 : 0;
      ctx.shadowColor = "#10b981";

      for (let x = 0; x < width; x++) {
        const progress = x / width;
        const envelope = Math.sin(progress * Math.PI);
        const y = centerY + Math.sin(progress * 8 + phase) * amplitude * envelope;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      phase += active ? 0.08 : 0.02;
      animId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [isSpeaking, isListening]);

  return (
    <div style={{ width: "100%", height: "64px", display: "grid", placeItems: "center" }}>
      <canvas ref={canvasRef} width={340} height={64} style={{ width: "100%", height: "64px" }} />
    </div>
  );
}
