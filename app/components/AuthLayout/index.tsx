interface AuthAlertProps {
  error: string | null;
  success: string | null;
}

/**
 * Reusable alert banner for auth forms.
 * Displays error (red) or success (green) messages.
 */
export function AuthAlert({ error, success }: AuthAlertProps) {
  if (!error && !success) return null;

  const isError = !!error;
  const colorClasses = isError
    ? "bg-red-100 border-red-400 text-red-700"
    : "bg-emerald-100 border-emerald-400 text-emerald-700";

  return (
    <div className={`px-4 py-3 rounded mb-4 text-sm border ${colorClasses}`}>
      {error || success}
    </div>
  );
}

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/**
 * Shared layout wrapper for all authentication pages.
 * Provides consistent card styling, title, and footer links.
 */
export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-theme-bg-secondary p-4">
      <div className="bg-theme-bg-primary p-8 rounded-xl shadow-lg max-w-md w-full border border-theme-border">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-theme-text-primary mb-2">{title}</h1>
          <p className="text-theme-text-secondary">{subtitle}</p>
        </div>

        {children}

        {footer && (
          <div className="mt-6 text-center space-y-2 text-sm text-theme-text-secondary">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/** Common "submit" button style for auth forms */
export function AuthSubmitButton({
  loading,
  loadingText,
  children,
  disabled,
}: {
  loading: boolean;
  loadingText: string;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={loading || disabled}
      className="halo-btn w-full py-2 px-4 bg-theme-accent-primary text-theme-bg-primary font-semibold rounded-lg hover:opacity-90 transition-opacity focus:ring-2 focus:ring-offset-2 focus:ring-theme-accent-primary disabled:opacity-50"
    >
      {loading ? loadingText : children}
    </button>
  );
}

/** Standard text input for auth forms */
export function AuthInput({
  id,
  label,
  type = "text",
  value,
  onChange,
  placeholder,
  required = true,
  minLength,
  disabled,
}: {
  id: string;
  label: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  minLength?: number;
  disabled?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-theme-text-secondary mb-1">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        minLength={minLength}
        disabled={disabled}
        className="w-full px-4 py-2 rounded-lg bg-theme-bg-secondary border border-theme-border text-theme-text-primary focus:ring-2 focus:ring-theme-accent-primary focus:border-transparent outline-none transition-all"
        placeholder={placeholder}
      />
    </div>
  );
}
