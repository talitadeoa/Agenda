import { useEffect, useState } from "react";
import type { ProjectColorIndex } from "@shared/types";

interface ProjectThumbnailProps {
  src?: string;
  name: string;
  color: ProjectColorIndex | number;
  size?: "card" | "detail";
  className?: string;
}

/**
 * Capa do projeto: mostra a imagem do link quando carrega e cai na inicial
 * sobre o gradiente da cor do projeto quando não há foto ou o link falha.
 */
export function ProjectThumbnail({
  src = "",
  name,
  color,
  size = "card",
  className = "",
}: ProjectThumbnailProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const normalizedSrc = src.trim();

  useEffect(() => {
    setFailedSrc(null);
  }, [normalizedSrc]);

  const showImage =
    normalizedSrc.length > 0 && failedSrc !== normalizedSrc;
  const initial = name.trim().charAt(0).toUpperCase() || "P";

  return (
    <span
      className={`project-thumb project-thumb--${size}${className ? ` ${className}` : ""}`}
      data-project-color={String(color)}
      data-has-image={showImage ? "true" : "false"}
      aria-hidden="true"
    >
      {showImage ? (
        <img
          src={normalizedSrc}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(normalizedSrc)}
        />
      ) : (
        <span className="project-thumb-fallback">{initial}</span>
      )}
    </span>
  );
}
