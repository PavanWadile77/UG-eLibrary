import React, { useEffect, useRef, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { AlertCircle, Bell, CheckCircle2, Loader2, Send } from 'lucide-react';
import { db, functions, isFirebaseDemo } from '../firebase';
import Header from '../components/Header';

interface NotificationSummary {
  id: string;
  sourceId?: string;
  title: string;
  body?: string;
  message?: string;
  type?: string;
  targetType?: string;
  educationCategory?: string;
  collegeCode?: string;
  branch?: string;
  semester?: string;
  recipientUserId?: string;
  createdAt: any;
  recipients: number;
}

function groupBySource(items: Array<{ id: string; [key: string]: any }>): NotificationSummary[] {
  const grouped = new Map<string, NotificationSummary>();
  for (const item of items) {
    const key = item.sourceId || item.id;
    const previous = grouped.get(key);
    if (previous) {
      previous.recipients += 1;
      continue;
    }
    grouped.set(key, { ...item, id: key, recipients: item.recipientUserId ? 1 : 0 } as NotificationSummary);
  }
  return [...grouped.values()].sort((a, b) => {
    const left = a.createdAt?.toMillis?.() ?? new Date(a.createdAt || 0).getTime();
    const right = b.createdAt?.toMillis?.() ?? new Date(b.createdAt || 0).getTime();
    return right - left;
  });
}

export default function Notifications() {
  const [notifications, setNotifications] = useState<NotificationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const requestId = useRef(crypto.randomUUID());

  useEffect(() => {
    if (isFirebaseDemo) {
      setNotifications([]);
      setLoading(false);
      return;
    }
    const historyQuery = query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(300));
    return onSnapshot(historyQuery, (snapshot) => {
      setNotifications(groupBySource(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))));
      setLoading(false);
      setError('');
    }, (snapshotError) => {
      console.error('Admin notification history listener failed:', snapshotError);
      setError('Could not load notification history.');
      setLoading(false);
    });
  }, []);

  const handleSend = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !body.trim()) {
      setError('Enter both a title and message.');
      return;
    }
    if (isFirebaseDemo || !functions) {
      setError('General announcements are available when the trusted Firebase Functions service is configured.');
      return;
    }
    setSending(true);
    setError('');
    setSuccess('');
    try {
      const send = httpsCallable(functions, 'sendGeneralAnnouncement');
      const result = await send({ title: title.trim(), body: body.trim(), requestId: requestId.current });
      const response = result.data as { recipientCount: number; alreadySent?: boolean };
      setSuccess(response.alreadySent
        ? `This announcement was already processed for ${response.recipientCount} eligible students.`
        : `General announcement saved for ${response.recipientCount} eligible students.`);
      requestId.current = crypto.randomUUID();
      setTitle('');
      setBody('');
    } catch (sendError: any) {
      console.error('Announcement delivery failed:', sendError);
      setError(sendError?.message || 'Announcement could not be sent. You can retry safely.');
    } finally {
      setSending(false);
    }
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'Unknown date';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
  };

  return (
    <div className="flex-1 bg-[#F8FAFC] dark:bg-slate-900 min-h-screen relative font-sans selection:bg-blue-100 transition-colors">
      <Header title="Notifications" />
      <main className="p-6 md:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        {isFirebaseDemo && <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm font-semibold text-blue-800">Demo mode does not create shared notification records.</div>}
        {error && <div role="alert" className="flex items-center gap-3 rounded-2xl bg-red-50 border border-red-100 p-4 text-sm font-bold text-red-700"><AlertCircle className="h-5 w-5" />{error}</div>}
        {success && <div role="status" className="flex items-center gap-3 rounded-2xl bg-emerald-50 border border-emerald-100 p-4 text-sm font-bold text-emerald-700"><CheckCircle2 className="h-5 w-5" />{success}</div>}

        <section className="rounded-[24px] border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-800 p-6 md:p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-2"><div className="p-2 bg-blue-50 rounded-xl text-blue-600"><Bell className="h-5 w-5" /></div><h2 className="text-xl font-extrabold text-slate-800 dark:text-white">New general announcement</h2></div>
          <p className="text-sm text-slate-500 mb-6">This explicit general mode creates a separate inbox record for each currently eligible student.</p>
          <form onSubmit={(event) => void handleSend(event)} className="space-y-4">
            <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} required placeholder="Announcement title" className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-5 py-3.5 text-sm font-medium outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20" />
            <textarea value={body} onChange={(event) => setBody(event.target.value)} maxLength={500} required rows={4} placeholder="Message" className="w-full resize-y rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 text-sm font-medium outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20" />
            <div className="flex justify-end"><button disabled={sending || !title.trim() || !body.trim()} className="flex items-center gap-2 rounded-full bg-blue-600 px-7 py-3 text-sm font-extrabold text-white shadow-md hover:bg-blue-700 disabled:opacity-50"><Send className="h-4 w-4" />{sending ? 'Sending…' : 'Send to eligible students'}</button></div>
          </form>
        </section>

        <section className="rounded-[24px] border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-800 shadow-sm overflow-hidden">
          <div className="border-b border-slate-100 px-6 md:px-8 py-6 bg-slate-50/50">
            <h2 className="font-extrabold text-slate-800 dark:text-white text-base">Notification history</h2>
            <p className="text-sm text-slate-500 mt-1">Recent notification sources, grouped across their recipient records.</p>
          </div>
          {loading ? <div className="flex items-center justify-center py-20 gap-3 text-slate-500"><Loader2 className="h-6 w-6 animate-spin" /><span className="font-bold">Loading…</span></div> : notifications.length === 0 ? <div className="py-20 text-center text-slate-400 font-medium">No notification records found.</div> : (
            <div className="divide-y divide-slate-100 dark:divide-slate-700/50">
              {notifications.map((notification) => (
                <article key={notification.id} className="px-6 md:px-8 py-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-slate-800 dark:text-slate-200">{notification.title || 'Legacy notification'}</h3>
                    <p className="text-sm text-slate-500 mt-2 leading-relaxed">{notification.body || notification.message || 'No message body was stored.'}</p>
                    <div className="flex flex-wrap items-center gap-2 mt-4 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      <span className="rounded-md bg-slate-100 px-2 py-1">{notification.targetType || 'legacy'}</span>
                      {notification.educationCategory && <span className="rounded-md bg-blue-50 text-blue-700 px-2 py-1">{notification.educationCategory}</span>}
                      {notification.collegeCode && notification.collegeCode !== '*' && <span className="rounded-md bg-blue-50 text-blue-700 px-2 py-1">College {notification.collegeCode}</span>}
                      {notification.branch && notification.branch !== '*' && <span className="rounded-md bg-blue-50 text-blue-700 px-2 py-1">{notification.branch}</span>}
                      {notification.semester && notification.semester !== '*' && <span className="rounded-md bg-indigo-50 text-indigo-700 px-2 py-1">Sem {notification.semester}</span>}
                      <span className="normal-case tracking-normal font-bold">{notification.recipients} recipient record{notification.recipients === 1 ? '' : 's'} in recent results</span>
                      <span className="normal-case tracking-normal font-bold">{formatDate(notification.createdAt)}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
