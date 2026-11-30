import { useMemo } from "react";

interface MoonDiscProps {
  stage: "new" | "full";
  date: string;
}

const MOON_TEXTURE = "/lunations/moon.webp";

function rotationFor(date: string): number {
  let hash = 2166136261;
  for (let index = 0; index < date.length; index += 1) {
    hash ^= date.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % 360;
}

/**
 * Photographic moon disc. The texture is rotated per date so the maria never
 * line up, and the dark row (new moons) is dimmed like earthshine.
 */
export function MoonDisc({ stage, date }: MoonDiscProps) {
  const rotation = useMemo(() => rotationFor(date), [date]);

  return (
    <span
      className={`lunations-moon-texture ${stage === "full" ? "is-lit" : "is-shadowed"}`}
      aria-hidden="true"
    >
      <img
        src={MOON_TEXTURE}
        alt=""
        draggable={false}
        decoding="async"
        style={{ transform: `rotate(${rotation}deg) scale(1.02)` }}
      />
    </span>
  );
}
