/**
 * Layout wrapper for unauthenticated pages (login, forgot-password, reset).
 * Centers content on a branded background.
 * @param {{ children: React.ReactNode }} props
 */
export default function AuthLayout({ children }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900">DPDPA Platform</h1>
          <p className="mt-1 text-sm text-gray-500">Data Protection & Privacy Compliance</p>
        </div>
        {children}
      </div>
    </div>
  );
}
