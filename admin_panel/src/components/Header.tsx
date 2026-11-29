import React, { useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, type Timestamp } from 'firebase/firestore';
import { Bell, ChevronRight, FileText, Library, Menu, PlayCircle, User } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { auth, db, isFirebaseDemo } from '../firebase';
import { MobileMenuContext } from '../App';
import { useIsMobile } from '../hooks/useIsMobile';
import {
  InboxNotification,
  listenForUnreadCount,
  listenForUnreadNotifications,
  markNotificationRead,
  ensureStudentNotificationEligibility,
  registerCurrentPushDevice,
} from '../services/notifications';
import { markThenHideNotification } from '../../../shared/notificationRead';

interface HeaderProps {
  title: React.ReactNode;
}

export default function Header({ title }: HeaderProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const isMobile = useIsMobile();
  const { setIsMobileMenuOpen } = useContext(MobileMenuContext);
  const [user, setUser] = useState<any>(auth?.currentUser ?? null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [notifications, setNotifications] = useState<InboxNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationError, setNotificationError] = useState('');
  const [readError, setReadError] = useState('');
  const [showNotifications, setShowNotifications] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const pendingReads = useRef(new Map<string, InboxNotification>());
  const uid = user?.uid as string | undefined;

  useEffect(() => {
    if (isFirebaseDemo) {
      const stored = localStorage.getItem('demo_user_profile');
      const profile = stored ? JSON.parse(stored) : null;
      setUserProfile(profile);
      setUser(profile?.userId ? { uid: profile.userId } : null);
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    if (!auth) return;
    return onAuthStateChanged(auth, (nextUser) => {
      pendingReads.current.clear();
      setNotifications([]);
      setUnreadCount(0);
      setNotificationError('');
      setReadError('');
      setShowNotifications(false);
      setUserProfile(null);
      setUser(nextUser);
    });
  }, []);

  useEffect(() => {
    if (!uid) {
      setUserProfile(null);
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    let cancelled = false;
    let unsubscribe: () => void = () => {};
    let unsubscribeCount: () => void = () => {};
    setNotifications([]);
    setUnreadCount(0);
    setNotificationError('');
    setReadError('');
    if (isFirebaseDemo) return () => { cancelled = true; };

    const loadProfileAndInbox = async () => {
      try {
        const profileSnap = await getDoc(doc(db, 'users', uid));
        if (cancelled || !profileSnap.exists()) return;
        let profile = profileSnap.data();
        if (profile.role !== 'student') {
          setUserProfile(profile);
          return;
        }
        const hasNotificationProfile = profile.status === 'active' &&
          typeof profile.notificationEligibleFrom?.toMillis === 'function' &&
          typeof profile.educationCategoryNormalized === 'string' &&
          typeof profile.collegeCodeNormalized === 'string' &&
          typeof profile.branchNormalized === 'string' &&
          typeof profile.semesterNormalized === 'string';
        if (!hasNotificationProfile) {
          try {
            await ensureStudentNotificationEligibility();
            const refreshedProfile = await getDoc(doc(db, 'users', uid));
            if (!refreshedProfile.exists()) return;
            profile = refreshedProfile.data();
          } catch (error) {
            if (cancelled) return;
            setUserProfile(profile);
            const code = (error as { code?: string })?.code;
            if (code === 'functions/failed-precondition') {
              setNotificationError('Complete your education category, college, branch, and semester in Profile Settings to receive notifications.');
            } else {
              setNotificationError('Could not initialize notification targeting. Please try again.');
            }
            console.error('Could not initialize notification eligibility:', error);
            return;
          }
        }
        if (cancelled) return;
        setUserProfile(profile);
        if (!profile.notificationEligibleFrom || profile.status !== 'active') return;
        unsubscribeCount = listenForUnreadCount(uid, setUnreadCount, (error) => {
          setNotificationError('Could not load unread count. Please try again.');
          console.error('Notification count listener failed:', error);
        });
        unsubscribe = listenForUnreadNotifications(
          uid,
          (profile.notificationEligibleFrom as Timestamp | undefined) ?? null,
          profile,
          (items) => {
            setNotifications(() => {
              const combined = [...items];
              pendingReads.current.forEach((item) => {
                if (!combined.some((candidate) => candidate.id === item.id)) combined.push(item);
              });
              return combined.sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis());
            });
            setNotificationError('');
          },
          (error) => {
            setNotificationError('Could not load notifications. Please try again.');
            console.error('Notification inbox listener failed:', error);
          },
        );
      } catch (error) {
        if (!cancelled) setNotificationError('Could not load notifications. Please try again.');
        console.error('Could not load notification profile:', error);
      }
    };
    void loadProfileAndInbox();
    return () => {
      cancelled = true;
      unsubscribe();
      unsubscribeCount();
    };
  }, [uid, userProfile?.educationCategory, userProfile?.dteCode, userProfile?.branch, userProfile?.semester]);

  useEffect(() => {
    if (!uid || !userProfile || isFirebaseDemo) return;
    void registerCurrentPushDevice(uid).catch((error) => {
      console.warn('Push registration was not completed.', error);
    });
  }, [uid, userProfile?.role, userProfile?.status, userProfile?.approved, userProfile?.notificationEligibleFrom,
    userProfile?.educationCategory, userProfile?.dteCode, userProfile?.branch, userProfile?.semester]);

  useEffect(() => {
    const handleProfileUpdate = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (detail) setUserProfile((previous: any) => ({ ...previous, ...detail }));
    };
    window.addEventListener('profileUpdated', handleProfileUpdate);
    return () => window.removeEventListener('profileUpdated', handleProfileUpdate);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) setShowNotifications(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNotificationClick = async (notification: InboxNotification) => {
    if (!uid || pendingReads.current.has(notification.id)) return;
    setReadError('');
    const openedWindow = notification.url ? window.open(notification.url, '_blank') : null;
    if (openedWindow) openedWindow.opener = null;
    pendingReads.current.set(notification.id, notification);
    await markThenHideNotification(
      notification.id,
      () => markNotificationRead(notification, uid),
      (notificationId) => {
        pendingReads.current.delete(notificationId);
        setNotifications((previous) => previous.filter((item) => item.id !== notificationId));
        setUnreadCount((previous) => Math.max(0, previous - 1));
        setShowNotifications(false);
        if (notification.url) {
          if (!openedWindow) window.open(notification.url, '_blank', 'noopener,noreferrer');
        } else if (notification.relatedFileId || notification.folderId) {
          navigate('/library', { state: { fileId: notification.relatedFileId, folderId: notification.folderId } });
        }
      },
      (error) => {
        pendingReads.current.delete(notification.id);
        setNotifications((previous) => previous.some((item) => item.id === notification.id)
          ? previous
          : [notification, ...previous]);
        setReadError('Could not mark this notification as read. It is still in your inbox.');
        console.error('Error marking notification read:', error);
      },
    );
  };

  const relativeTime = (timestamp: any) => {
    if (!timestamp) return 'Just now';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const minutes = Math.floor((Date.now() - date.getTime()) / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
    return date.toLocaleDateString();
  };

  const notificationPanel = (
    <div className={`absolute right-0 mt-3 w-[min(420px,calc(100vw-24px))] overflow-hidden rounded-[24px] border border-slate-100 bg-white shadow-[0_16px_40px_rgba(0,0,0,0.12)] z-50 flex flex-col origin-top-right animate-in zoom-in-95 duration-200 ${isMobile ? 'right-[-48px]' : ''}`}>
      <div className="p-5 border-b border-slate-100 bg-slate-50/50">
        <h3 className="font-extrabold text-slate-800 text-[16px]">Notifications</h3>
        <p className="text-[13px] text-slate-500 font-medium">{unreadCount} unread notification{unreadCount === 1 ? '' : 's'}</p>
        {notificationError && <p role="alert" className="mt-2 text-[12px] font-bold text-rose-600">{notificationError}</p>}
        {readError && <p role="alert" className="mt-2 text-[12px] font-bold text-rose-600">{readError}</p>}
      </div>
      <div className="max-h-[400px] overflow-y-auto custom-scrollbar">
        {notifications.length === 0 ? (
          <div className="p-8 text-center flex flex-col items-center">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4"><Bell className="w-8 h-8 text-slate-300" /></div>
            <p className="font-bold text-slate-600 text-[15px]">You're all caught up!</p>
            <p className="text-[13px] text-slate-400 font-medium mt-1">No new notifications right now.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {notifications.map((notification) => {
              const isBroadcast = notification.targetType === 'general';
              return (
                <button key={notification.id} type="button" onClick={() => void handleNotificationClick(notification)} className="w-full text-left p-4 hover:bg-slate-50 transition-colors cursor-pointer flex gap-4 bg-blue-50/30">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 shadow-sm ${isBroadcast ? 'bg-amber-100 text-amber-600' : notification.type === 'Video Links' ? 'bg-red-100 text-red-600' : notification.type === 'Books' ? 'bg-indigo-100 text-indigo-600' : 'bg-blue-100 text-blue-600'}`}>
                    {isBroadcast ? <Bell className="w-5 h-5" /> : notification.type === 'Video Links' ? <PlayCircle className="w-5 h-5" /> : notification.type === 'Books' ? <Library className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                  </div>
                  <span className="flex-1 min-w-0">
                    <span className="flex items-start justify-between gap-2 mb-1">
                      <span className="text-[14px] leading-tight truncate pr-2 font-extrabold text-slate-900">{notification.title}</span>
                      <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap shrink-0 mt-0.5">{relativeTime(notification.createdAt)}</span>
                    </span>
                    <span className="block text-[13px] font-medium text-slate-500 line-clamp-2 leading-relaxed">{notification.body}</span>
                    {!isBroadcast && <span className="mt-2 inline-block text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-100 text-slate-500">{notification.type}</span>}
                  </span>
                  <span className="w-2 h-2 rounded-full bg-blue-600 self-center shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </div>
      <div className="p-3 border-t border-slate-100 bg-slate-50 text-center">
        <button type="button" onClick={() => { setShowNotifications(false); navigate(userProfile?.role === 'admin' ? '/notifications' : '/library'); }} className="text-[13px] font-extrabold text-blue-600 hover:text-blue-800 transition-colors flex items-center justify-center gap-1 w-full p-2">
          {userProfile?.role === 'admin' ? 'Open notification management' : 'Browse library'} <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <header className={`flex ${isMobile ? 'flex-col min-h-[5rem] py-3 gap-4' : 'min-h-[6rem] py-4 items-center justify-between'} w-full border-b border-slate-200/50 bg-white/70 backdrop-blur-xl px-4 md:px-12 shrink-0 sticky top-0 z-30 shadow-[0_2px_20px_rgba(0,0,0,0.02)]`}>
      <div className={`flex ${isMobile ? 'items-center justify-between w-full' : 'items-center flex-1 min-w-0 mr-4'}`}>
        <button type="button" onClick={() => setIsMobileMenuOpen(true)} className={`text-slate-400 hover:text-slate-800 hover:bg-slate-50 p-2.5 rounded-2xl transition-colors shrink-0 ${isMobile ? '-ml-2' : 'mr-4 md:hidden'}`}>
          <Menu className="h-6 w-6" />
        </button>
        {!isMobile && <div className="text-[24px] md:text-[28px] font-extrabold text-slate-800 tracking-tight min-w-0 flex-1">{title}</div>}
        <div className={`flex items-center gap-3 ${isMobile ? 'shrink-0' : 'gap-6 md:gap-10'}`}>
          <div className="relative" ref={dropdownRef}>
            <button type="button" aria-label="Open notifications" onClick={() => setShowNotifications(!showNotifications)} className="relative p-3 text-slate-500 hover:text-[#2563EB] bg-slate-50/50 border border-slate-200/60 hover:bg-white hover:shadow-[0_4px_12px_rgba(37,99,235,0.1)] hover:border-[#2563EB]/20 rounded-full transition-all group duration-300">
              <Bell className="h-5 w-5 transition-transform group-hover:rotate-12 group-active:-rotate-12" />
              {unreadCount > 0 && <span className="absolute -top-1 -right-1 h-5 min-w-5 px-1 flex items-center justify-center rounded-full bg-rose-500 text-white text-[10px] font-bold border-2 border-white shadow-[0_0_8px_rgba(244,63,94,0.6)]">{unreadCount > 99 ? '99+' : unreadCount}</span>}
            </button>
            {showNotifications && notificationPanel}
          </div>
          {!isMobile && <div className="h-10 w-[1px] bg-slate-200/70 hidden md:block" />}
          <button type="button" aria-label="Open profile settings" onClick={() => location.pathname !== '/profile-settings' && navigate('/profile-settings')} className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-[#2563EB] to-[#3B82F6] text-white shadow-[0_4px_12px_rgba(37,99,235,0.25)] ring-2 ring-white">
            <User className="h-5 w-5" />
          </button>
        </div>
      </div>
      <div className={`text-[24px] ${isMobile ? 'font-extrabold px-1 pb-1' : 'hidden'} text-slate-800 tracking-tight w-full whitespace-normal break-normal leading-tight`}>{title}</div>
    </header>
  );
}
