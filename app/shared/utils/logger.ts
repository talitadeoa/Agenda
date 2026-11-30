/**
 * Safe logging utilities that suppress sensitive data in production
 */

const isDevelopment = typeof process !== 'undefined'
    ? process.env.NODE_ENV === 'development'
    : (typeof window !== 'undefined' && (window as any).__DEV__);

export function devLog(...args: any[]): void {
    if (isDevelopment) {
        console.log(...args);
    }
}

export function logError(context: string, error: unknown): void {
    if (error) {
        console.error(context, error);
    }
}

export function getErrorMessage(raw: unknown): string {
    if (raw instanceof Error) return raw.message;
    if (typeof raw === "object" && raw !== null && "message" in raw) {
        const message = (raw as { message: unknown }).message;
        if (typeof message === "string") return message;
    }
    if (typeof raw === "string") return raw;
    return "";
}
