import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, AlertTriangle, Clock, CheckCircle, Send, Paperclip,
  XCircle, ChevronUp, MessageSquare,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getQueryDetail, addQueryMessage, closeQuery, escalateQuery } from '../../api/queries.js';
import { useAuth } from '../../hooks/useAuth.js';
import { getRoleForOrg } from '../../utils/permissions.js';
import Button from '../../components/Button.jsx';

const PRIORITY_COLORS = { high: 'bg-red-100 text-red-700', medium: 'bg-yellow-100 text-yellow-700', low: 'bg-green-100 text-green-700' };
const STATUS_COLORS = { open: 'bg-blue-100 text-blue-700', responded: 'bg-teal-100 text-teal-700', under_review: 'bg-purple-100 text-purple-700', closed: 'bg-gray-100 text-gray-600', escalated: 'bg-red-100 text-red-700' };

/**
 * Query detail page with message thread and actions.
 * @returns {JSX.Element}
 */
export default function QueryDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [query, setQuery] = useState(null);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const fetchQuery = useCallback(async () => {
    try {
      const res = await getQueryDetail(id);
      setQuery(res.data.data);
    } catch {
      toast.error('Failed to load query');
    }
    setLoading(false);
  }, [id]);

  useEffect(() => { fetchQuery(); }, [fetchQuery]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [query?.messages?.length]);

  if (loading) return <div className="py-12 text-center text-gray-400">Loading...</div>;
  if (!query) return <div className="py-12 text-center text-red-500">Query not found</div>;

  const isAssessor = user?.isPlatformAdmin || getRoleForOrg(user, query.audit?.organizationId) === 'assessment_executive';
  const isClosed = query.status === 'closed';
  const isOverdue = query.slaDeadline && new Date(query.slaDeadline) < new Date() && !isClosed && query.slaRemainingSeconds == null;

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    setSending(true);
    try {
      await addQueryMessage(id, { message: replyText.trim() });
      setReplyText('');
      await fetchQuery();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to send message');
    }
    setSending(false);
  };

  const handleClose = async () => {
    setActionLoading(true);
    try {
      await closeQuery(id);
      toast.success('Query closed');
      await fetchQuery();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to close query');
    }
    setActionLoading(false);
  };

  const handleEscalate = async () => {
    setActionLoading(true);
    try {
      await escalateQuery(id);
      toast.success('Query escalated');
      await fetchQuery();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to escalate');
    }
    setActionLoading(false);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex items-start gap-3">
        <button onClick={() => navigate(-1)} className="mt-1 rounded p-1 hover:bg-gray-100">
          <ArrowLeft size={20} />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <span className="font-mono text-sm font-medium text-primary-600">{query.queryRef}</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[query.status]}`}>
              {query.status.replace('_', ' ')}
            </span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${PRIORITY_COLORS[query.priority]}`}>
              {query.priority}
            </span>
            {query.escalationLevel > 0 && (
              <span className="flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-xs font-medium text-orange-700">
                <AlertTriangle size={12} /> Level {query.escalationLevel}
              </span>
            )}
          </div>
          <h1 className="mt-1 text-xl font-bold text-gray-900">{query.subject}</h1>
          <p className="mt-1 text-sm text-gray-500">
            Raised by {query.raisedByUser?.name || query.raisedByUser?.email} &middot; {new Date(query.createdAt).toLocaleDateString()}
            {query.control && <> &middot; Control: {query.control.controlRef || query.control.ref}</>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isAssessor && !isClosed && (
            <>
              <Button variant="secondary" size="sm" onClick={handleEscalate} disabled={actionLoading}>
                <ChevronUp size={14} className="mr-1" /> Escalate
              </Button>
              <Button variant="secondary" size="sm" onClick={handleClose} disabled={actionLoading}>
                <XCircle size={14} className="mr-1" /> Close
              </Button>
            </>
          )}
        </div>
      </div>

      {/* SLA indicator */}
      <div className={`flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm ${isOverdue ? 'bg-red-50 text-red-700' : isClosed ? 'bg-gray-50 text-gray-500' : 'bg-blue-50 text-blue-700'}`}>
        <Clock size={16} />
        {isClosed ? (
          <span>Closed on {new Date(query.closedAt).toLocaleDateString()} by {query.closedByUser?.name || query.closedByUser?.email}</span>
        ) : isOverdue ? (
          <span className="font-semibold">SLA breached — deadline was {new Date(query.slaDeadline).toLocaleString()}</span>
        ) : query.slaDeadline ? (
          <span>SLA deadline: {new Date(query.slaDeadline).toLocaleString()}</span>
        ) : (
          <span>No SLA set</span>
        )}
      </div>

      {/* Description */}
      <div className="rounded-lg border border-gray-200 bg-white p-6">
        <h3 className="text-sm font-semibold uppercase text-gray-500">Description</h3>
        <p className="mt-2 whitespace-pre-wrap text-sm text-gray-700">{query.description}</p>
      </div>

      {/* Message Thread */}
      <div className="rounded-lg border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-6 py-3">
          <h3 className="text-sm font-semibold text-gray-700">
            Messages ({query.messages?.length || 0})
          </h3>
        </div>

        <div className="max-h-[500px] overflow-y-auto px-6 py-4">
          {(!query.messages || query.messages.length === 0) ? (
            <div className="py-8 text-center text-gray-400">
              <MessageSquare size={32} className="mx-auto mb-2 text-gray-300" />
              <p className="text-sm">No messages yet</p>
            </div>
          ) : (
            <div className="space-y-4">
              {query.messages.map((msg) => {
                const isMe = msg.senderId === user?.id;
                return (
                  <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[75%] rounded-lg px-4 py-3 ${isMe ? 'bg-primary-50 text-primary-900' : 'bg-gray-100 text-gray-900'}`}>
                      <div className="mb-1 flex items-center gap-2">
                        <span className="text-xs font-semibold">{msg.sender?.name || msg.sender?.email}</span>
                        <span className="text-xs text-gray-400">{new Date(msg.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="whitespace-pre-wrap text-sm">{msg.message}</p>
                      {msg.attachments?.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {msg.attachments.map((att) => (
                            <div key={att.id} className="flex items-center gap-1.5 text-xs text-gray-500">
                              <Paperclip size={12} />
                              <span>{att.fileName}</span>
                              <span className="text-gray-400">({Math.round(att.fileSize / 1024)} KB)</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Reply box */}
        {!isClosed && (
          <form onSubmit={handleSendMessage} className="flex items-end gap-2 border-t border-gray-200 px-6 py-4">
            <textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              rows={2}
              className="flex-1 resize-none rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
              placeholder="Type your reply..."
            />
            <Button type="submit" variant="primary" size="sm" disabled={sending || !replyText.trim()}>
              <Send size={14} className="mr-1" /> {sending ? 'Sending...' : 'Send'}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
