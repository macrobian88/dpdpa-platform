import { useState } from 'react';
import { Link } from 'react-router-dom';
import { requestPasswordReset } from '../../api/auth.js';
import Button from '../../components/Button.jsx';
import toast from 'react-hot-toast';

/**
 * Forgot-password page — sends an OTP to the user's email.
 * @returns {JSX.Element}
 */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
      toast.success('Reset instructions sent to your email');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 rounded-lg bg-white p-8 shadow">
      {sent ? (
        <p className="text-center text-sm text-gray-600">Check your email for reset instructions.</p>
      ) : (
        <>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700">Email</label>
            <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
          </div>
          <Button type="submit" disabled={loading} className="w-full">{loading ? 'Sending...' : 'Send reset link'}</Button>
        </>
      )}
      <p className="text-center text-sm text-gray-500">
        <Link to="/login" className="text-primary-600 hover:underline">Back to login</Link>
      </p>
    </form>
  );
}
