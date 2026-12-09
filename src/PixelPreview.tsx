import { useEffect, useRef } from 'react';
import { createPixelBreathing, PIXEL_HEIGHT, PIXEL_WIDTH } from './pixel-breathing';

export function PixelPreview({ piece }: { piece: ReturnType<typeof createPixelBreathing> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = ref.current?.getContext('2d');
    if (!context) return;
    const image = context.createImageData(PIXEL_WIDTH, PIXEL_HEIGHT);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const duration = Math.max(1, piece.active.length) * 2;
    let request = 0;
    let previous = -1;
    let start: number | undefined;

    const paint = (time: number) => {
      start ??= time;
      const tick = Math.floor((time - start) * 12 / 1000);
      if (tick !== previous) {
        const pixels = piece.frame(tick / (duration * 12));
        for (let i = 0; i < pixels.length; i++) {
          image.data.set(piece.palette[pixels[i]], i * 4);
          image.data[i * 4 + 3] = pixels[i] === 0 ? 0 : 255;
        }
        context.putImageData(image, 0, 0);
        previous = tick;
      }
      if (!motion.matches) request = requestAnimationFrame(paint);
    };
    const restart = () => {
      cancelAnimationFrame(request);
      start = undefined;
      previous = -1;
      request = requestAnimationFrame(paint);
    };

    restart();
    motion.addEventListener('change', restart);
    return () => {
      cancelAnimationFrame(request);
      motion.removeEventListener('change', restart);
    };
  }, [piece]);

  return <canvas ref={ref} className="pixel-preview" width={PIXEL_WIDTH} height={PIXEL_HEIGHT}
    role="img" aria-label="Pixel art breathing style preview" />;
}
