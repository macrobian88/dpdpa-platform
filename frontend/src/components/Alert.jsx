import { AlertCircle, CheckCircle, Info, AlertTriangle } from 'lucide-react';

const VARIANTS = {
  info: { icon: Info, bg: 'bg-blue-50', text: 'text-blue-800', border: 'border-blue-200' },
  success: { icon: CheckCircle, bg: 'bg-green-50', text: 'text-green-800', border: 'border-green-200' },
  warning: { icon: AlertTriangle, bg: 'bg-yellow-50', text: 'text-yellow-800', border: 'border-yellow-200' },
  error: { icon: AlertCircle, bg: 'bg-red-50', text: 'text-red-800', border: 'border-red-200' },
};

/**
 * Contextual alert banner for inline feedback.
 * @param {{ variant?: 'info'|'success'|'warning'|'error', children: React.ReactNode, className?: string }} props
 */
export default function Alert({ variant = 'info', children, className = '' }) {
  const { icon: Icon, bg, text, border } = VARIANTS[variant];
  return (
    <div className={`flex items-start gap-3 rounded-lg border p-4 ${bg} ${text} ${border} ${className}`} role="alert">
      <Icon size={18} className="mt-0.5 shrink-0" />
      <div className="text-sm">{children}</div>
    </div>
  );
}
