import React, { useState, useEffect, createContext } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { Loader2 } from 'lucide-react';
import { auth, db, functions, isFirebaseDemo } from './firebase';

import Sidebar from './components/Sidebar';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Onboarding from './pages/Onboarding';
import StudentLibrary from './pages/StudentLibrary';
import CompetitiveExams from './pages/CompetitiveExams';
import TeacherUpload from './pages/TeacherUpload';
import TeacherMyUploads from './pages/TeacherMyUploads';
import TeacherSubjects from './pages/TeacherSubjects';
import TeacherLibrary from './pages/TeacherLibrary';
import TeacherCompetitive from './pages/TeacherCompetitive';
import ProfileSettings from './pages/ProfileSettings';
import CollegeManagement from './pages/CollegeManagement';
import ContentManagement from './pages/ContentManagement';
import UserManagement from './pages/UserManagement';
import Notifications from './pages/Notifications';

export const MobileMenuContext = createContext({
  isMobileMenuOpen: false,
  setIsMobileMenuOpen: (_val: boolean) => {}
});

interface ProtectedLayoutProps {
  children: React.ReactNode;
}

function ProtectedLayout({ children, requireRole }: ProtectedLayoutProps & { requireRole?: string[] }) {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (isFirebaseDemo) {
      const isLogged = localStorage.getItem('demo_admin_logged_in') === 'true';
      if (isLogged) {
        setCurrentUser({
          uid: 'demo_admin',
          displayName: 'Demo User',
          email: 'user@demo.ug-elibrary.com'
        });
        
        // In demo mode, simulate reading a saved profile
        const storedProfile = localStorage.getItem('demo_user_profile');
        if (storedProfile) {
          setUserProfile(JSON.parse(storedProfile));
        } else {
          // If no profile, they need onboarding
          setUserProfile(null);
        }
      } else {
        setCurrentUser(null);
        setUserProfile(null);
      }
      setCheckingAuth(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setUserProfile(null);
      setCheckingAuth(true);
      if (user) {
        try {
          let userDoc = await getDoc(doc(db, 'users', user.uid));
          if (userDoc.exists()) {
            let profile = userDoc.data();
            if (profile.role === 'student' && functions) {
              try {
                await httpsCallable(functions, 'ensureNotificationEligibility')();
                userDoc = await getDoc(doc(db, 'users', user.uid));
                if (userDoc.exists()) profile = userDoc.data();
              } catch (error) {
                // Inbox access fails closed until the server initializes eligibility.
                console.warn('Notification eligibility could not be initialized.', error);
              }
            }
            if (auth.currentUser?.uid === user.uid) setUserProfile(profile);
          } else {
            if (auth.currentUser?.uid === user.uid) setUserProfile(null);
          }
        } catch (e) {
          console.error("Authentication verify error:", e);
          if (auth.currentUser?.uid === user.uid) setUserProfile(null);
        }
      } else {
        setCurrentUser(null);
        setUserProfile(null);
      }
      if (!user || auth.currentUser?.uid === user.uid) setCheckingAuth(false);
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    const handleProfileUpdate = (e: any) => {
      setUserProfile((prev: any) => ({ ...prev, ...e.detail }));
    };
    window.addEventListener('profileUpdated', handleProfileUpdate);
    return () => window.removeEventListener('profileUpdated', handleProfileUpdate);
  }, []);

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (userProfile?.status === 'suspended' || userProfile?.approved === false && userProfile?.role === 'student') {
    return <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-center">
      <div className="max-w-md rounded-2xl border border-rose-100 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-extrabold text-slate-900">Account access is unavailable</h1>
        <p className="mt-2 text-sm text-slate-600">Please contact your UG eLibrary administrator for help.</p>
      </div>
    </div>;
  }

  if (userProfile?.role === 'teacher' && userProfile?.status !== 'active') {
    return <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-center">
      <div className="max-w-md rounded-2xl border border-blue-100 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-extrabold text-slate-900">Teacher access is pending approval</h1>
        <p className="mt-2 text-sm text-slate-600">Your verified teaching profile will be available after an administrator approves it.</p>
      </div>
    </div>;
  }

  // If user is logged in but has no profile, force them to onboarding
  if (!userProfile && window.location.pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace />;
  }

  // If a specific role is required and user doesn't have it, redirect to home
  if (requireRole && userProfile && !requireRole.includes(userProfile.role)) {
    return <Navigate to="/" replace />;
  }

  return (
    <MobileMenuContext.Provider value={{ isMobileMenuOpen, setIsMobileMenuOpen }}>
      <div className={`flex min-h-screen bg-slate-50 ${window.location.pathname !== '/onboarding' ? 'md:pl-72' : ''} relative`}>
        {window.location.pathname !== '/onboarding' && <Sidebar userProfile={userProfile} />}
        <div className="flex flex-1 flex-col overflow-hidden w-full">
          {children}
        </div>
      </div>
    </MobileMenuContext.Provider>
  );
}

export default function App() {
  useEffect(() => {
    if (localStorage.getItem('theme') === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>
        {/* Auth page */}
        <Route path="/login" element={<Login />} />

        {/* Console dashboard routes */}
        <Route 
          path="/" 
          element={
            <ProtectedLayout>
              <Dashboard />
            </ProtectedLayout>
          } 
        />
        <Route 
          path="/onboarding" 
          element={
            <ProtectedLayout>
              <Onboarding />
            </ProtectedLayout>
          } 
        />
        <Route 
          path="/library" 
          element={
            <ProtectedLayout requireRole={['student']}>
              <StudentLibrary />
            </ProtectedLayout>
          } 
        />
        <Route 
          path="/competitive" 
          element={
            <ProtectedLayout requireRole={['student']}>
              <CompetitiveExams />
            </ProtectedLayout>
          } 
        />
        <Route 
          path="/upload" 
          element={
            <ProtectedLayout requireRole={['teacher']}>
              <TeacherUpload />
            </ProtectedLayout>
          } 
        />
        <Route 
          path="/teacher-library" 
          element={
            <ProtectedLayout requireRole={['teacher']}>
              <TeacherLibrary />
            </ProtectedLayout>
          } 
        />
        <Route 
          path="/teacher-competitive" 
          element={
            <ProtectedLayout requireRole={['teacher']}>
              <TeacherCompetitive />
            </ProtectedLayout>
          } 
        />
        <Route 
          path="/my-uploads" 
          element={
            <ProtectedLayout requireRole={['teacher']}>
              <TeacherMyUploads />
            </ProtectedLayout>
          } 
        />
        <Route 
          path="/subjects" 
          element={
            <ProtectedLayout requireRole={['teacher']}>
              <TeacherSubjects />
            </ProtectedLayout>
          } 
        />
        <Route 
          path="/profile-settings" 
          element={
            <ProtectedLayout requireRole={['student', 'teacher', 'admin']}>
              <ProfileSettings />
            </ProtectedLayout>
          } 
        />
        <Route 
          path="/colleges" 
          element={
            <ProtectedLayout requireRole={['admin']}>
              <CollegeManagement />
            </ProtectedLayout>
          } 
        />
        <Route 
          path="/content" 
          element={
            <ProtectedLayout requireRole={['admin']}>
              <ContentManagement />
            </ProtectedLayout>
          } 
        />
        <Route 
          path="/users" 
          element={
            <ProtectedLayout requireRole={['admin']}>
              <UserManagement />
            </ProtectedLayout>
          } 
        />
        <Route 
          path="/notifications" 
          element={
            <ProtectedLayout requireRole={['admin']}>
              <Notifications />
            </ProtectedLayout>
          } 
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
