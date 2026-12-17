import { Facehash } from "facehash";
import type { CSSProperties } from "react";
import { isChristmasSeason } from "@shared/utils/christmas";
import { SantaHat } from "../Christmas/SantaHat";

interface UserAvatarProps {
    user?: {
        id?: string;
        email?: string;
        user_metadata?: {
            full_name?: string;
            avatar_url?: string;
            avatar_color?: string;
        };
    } | null;
    size?: number;
    className?: string;
    flip?: boolean;
    colors?: string[];
    style?: CSSProperties;
    /** Allow consumers to opt out of the default solid background */
    background?: boolean;
    showSkeleton?: boolean;
}

// Default vibrant colors for avatar
const DEFAULT_COLORS = ["#FF6B6B", "#4ECDC4", "#45B7D1", "#FFA07A", "#98D8C8"];

export function UserAvatar({
    user,
    size = 32,
    className = "",
    flip: flipProp = undefined, // Allow explicit control
    colors = DEFAULT_COLORS, // Use colorful defaults instead of undefined
    style,
    background = true,
    showSkeleton = false,
}: UserAvatarProps) {
    // Use name or email as primary seed to ensure the initial letter matches the user's name
    const seed = user?.user_metadata?.full_name || user?.email || user?.id || "guest";
    const avatarUrl = user?.user_metadata?.avatar_url;
    const avatarColor = user?.user_metadata?.avatar_color;
    const showChristmasHat = !showSkeleton && isChristmasSeason();

    const baseClass = "user-avatar-face inline-flex items-center justify-center rounded-full overflow-hidden";
    const flipClass = flipProp === true ? "transform scale-x-[-1]" : "";
    const faceClass = `${baseClass} ${flipClass}`.trim();
    const shellClass = `user-avatar-shell relative inline-flex shrink-0 items-center justify-center ${className}`.trim();
    const shellStyle: CSSProperties = { width: size, height: size };

    const fallbackBackground: CSSProperties = background
        ? {
              background:
                  "linear-gradient(135deg, var(--color-theme-surface-muted, rgba(148, 163, 184, 0.25)), var(--color-theme-surface, rgba(226, 232, 240, 0.35)))",
              border: "1px solid var(--color-theme-border, rgba(148, 163, 184, 0.4))",
              color: "var(--color-theme-text-primary, #0f172a)",
          }
        : {};

    const content = showSkeleton ? (
        <div
            className={`${faceClass} animate-pulse bg-gray-300 dark:bg-gray-600`}
            style={{ width: "100%", height: "100%", ...style }}
        />
    ) : avatarUrl ? (
        <div
            className={faceClass}
            style={{ width: "100%", height: "100%", ...fallbackBackground, ...style }}
        >
            <img
                src={avatarUrl}
                alt="Avatar"
                style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    display: "block",
                }}
                onError={(e) => {
                    // Fallback to FaceHash if image fails to load
                    (e.target as HTMLImageElement).style.display = "none";
                }}
            />
        </div>
    ) : (
        <div
            className={faceClass}
            style={{ width: "100%", height: "100%", filter: "none", ...fallbackBackground, ...style }}
        >
            <Facehash
                name={seed}
                size={size}
                variant="gradient"
                enableBlink={true}
                colors={avatarColor ? [avatarColor] : colors}
            />
        </div>
    );

    return (
        <span className={shellClass} style={shellStyle}>
            {content}
            {showChristmasHat && <SantaHat />}
        </span>
    );
}
