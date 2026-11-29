import React, { useState, useEffect } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db, isFirebaseDemo, auth } from '../firebase';
import Header from '../components/Header';
import { Users, FileText, Download, Eye, School, PlayCircle, BookOpen, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const AdminAnalytics = React.lazy(() => import('../components/AdminAnalytics'));

interface RecentActivity {
  id: string;
  name: string;
  uploadedBy: string;
  timestamp: string;
  type: string;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [userProfile, setUserProfile] = useState<any>(null);
  const [stats, setStats] = useState({
    studentsCount: 0,
    teachersCount: 0,
    collegesCount: 0,
    filesCount: 0,
    totalDownloads: 0,
    totalViews: 0
  });
  const [loading, setLoading] = useState(true);
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>([]);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        
        let profile = null;
        if (isFirebaseDemo) {
          const stored = localStorage.getItem('demo_user_profile');
          if (stored) profile = JSON.parse(stored);
        } else {
          const u = auth?.currentUser;
          if (u) {
            const snap = await getDocs(query(collection(db, 'users'), where('userId', '==', u.uid)));
            if (!snap.empty) profile = snap.docs[0].data();
          }
        }
        setUserProfile(profile);

        // Fetch Stats for Admin
        if (profile?.role === 'admin' || isFirebaseDemo) {
          if (isFirebaseDemo) {
            const colsStored = localStorage.getItem('demo_colleges');
            const colleges = colsStored ? JSON.parse(colsStored).length : 4;
            const filesStored = localStorage.getItem('demo_resources');
            const filesList = filesStored ? JSON.parse(filesStored) : [];
            let downloads = 0; let views = 0;
            const activities: RecentActivity[] = [];

            filesList.forEach((f: any) => {
              downloads += (f.downloads || 0);
              views += (f.views || 0);
              activities.push({
                id: f.id, name: f.title || 'Untitled', uploadedBy: f.uploadedByName || 'Admin', timestamp: f.createdAt || new Date().toISOString(), type: f.type || 'Notes'
              });
            });

            const studentsStored = localStorage.getItem('demo_users');
            const studentsCount = studentsStored ? JSON.parse(studentsStored).length : 8;

            setRecentActivities(activities.slice(0, 5));
            setStats({ studentsCount, teachersCount: 0, collegesCount: colleges, filesCount: filesList.length, totalDownloads: downloads, totalViews: views });
          } else {
            // Real fetch (simplified for Phase 3)
            const collegesSnap = await getDocs(collection(db, 'colleges'));
            setStats(s => ({ ...s, collegesCount: collegesSnap.size }));
          }
        } else if (profile?.role === 'teacher') {
          if (isFirebaseDemo) {
            const filesStored = localStorage.getItem('demo_resources');
            const filesList = filesStored ? JSON.parse(filesStored) : [];
            const myFiles = filesList.filter((f: any) => f.uploadedBy === (auth?.currentUser?.uid || 'demo_admin'));
            const activities: RecentActivity[] = myFiles.map((f: any) => ({
              id: f.id, name: f.title || 'Untitled', uploadedBy: 'Me', timestamp: f.createdAt || new Date().toISOString(), type: f.type || 'Notes'
            }));
            activities.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
            setRecentActivities(activities.slice(0, 3));
            setStats(s => ({ ...s, filesCount: myFiles.length }));
          } else {
            const u = auth?.currentUser;
            if (u) {
              const snap = await getDocs(query(collection(db, 'resources'), where('uploadedBy', '==', u.uid)));
              const activities: RecentActivity[] = snap.docs.map(d => {
                const data = d.data();
                return {
                  id: d.id, name: data.title || data.name || 'Untitled', uploadedBy: 'Me', timestamp: data.createdAt || new Date().toISOString(), type: data.type || 'Notes'
                };
              });
              activities.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
              setRecentActivities(activities.slice(0, 3));
              setStats(s => ({ ...s, filesCount: snap.size }));
            }
          }
        }
      } catch (err) {
        console.error("Dashboard loading failed:", err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  if (loading) {
    return (
      <div className="flex-1 bg-[#F8FAFC] min-h-screen">
        <Header title="Dashboard Overview" />
        <div className="h-1.5 bg-blue-100/50 w-full overflow-hidden">
          <div className="animate-progress h-full bg-blue-600 w-1/3 rounded-full"></div>
        </div>
      </div>
    );
  }

  // ==== STUDENT VIEW ====
  if (userProfile?.role === 'student') {
    return (
      <div className="flex-1 bg-[#F8FAFC] min-h-screen transition-colors font-sans relative">
        <div className="absolute top-0 left-0 w-full h-96 bg-gradient-to-b from-blue-50/80 to-transparent pointer-events-none"></div>
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-blue-300/10 rounded-full blur-[100px] pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-indigo-300/10 rounded-full blur-[100px] pointer-events-none"></div>
        
        <Header 
          title={
            <div>
              <h2 className="text-[24px] md:text-[32px] font-extrabold text-slate-800 tracking-tight leading-tight whitespace-normal break-normal animate-in fade-in slide-in-from-left-[25px] duration-[500ms] delay-[100ms] fill-mode-both ease-out">
                Welcome back, {userProfile.name ? userProfile.name.split(' ')[0] : 'Pavan'}!
              </h2>
              <p className="text-slate-500 font-medium text-[15px] mt-1 animate-in fade-in slide-in-from-left-[25px] duration-[600ms] delay-[250ms] fill-mode-both ease-out">
                Continue your learning journey.
              </p>
            </div>
          } 
        />
        <main className="p-6 md:p-10 max-w-7xl mx-auto relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
            <button onClick={() => navigate('/library')} className="group text-left bg-gradient-to-br from-[#2563EB] to-[#4F46E5] p-6 md:p-10 rounded-[24px] md:rounded-[28px] shadow-[0_25px_60px_rgba(37,99,235,0.25)] hover:shadow-[0_30px_70px_rgba(37,99,235,0.3)] hover:-translate-y-1.5 transition-all duration-300 relative overflow-hidden flex flex-col justify-between min-h-[240px] md:min-h-[260px]">
              <div className="absolute top-0 right-0 w-80 h-80 bg-white/10 rounded-full blur-3xl -mr-20 -mt-20 group-hover:bg-white/20 transition-colors duration-500"></div>
              <div>
                <div className="h-16 w-16 bg-white/20 backdrop-blur-md border border-white/20 rounded-full flex items-center justify-center mb-6 shadow-inner group-hover:scale-110 transition-transform duration-300">
                  <BookOpen className="h-8 w-8 text-white drop-shadow-md" />
                </div>
                <h2 className="text-[32px] font-extrabold mb-3 text-white tracking-tight relative z-10">My Library</h2>
                <p className="text-blue-100 font-medium text-[16px] relative z-10 max-w-[280px]">Browse {userProfile.branch} materials for {userProfile.collegeName}.</p>
              </div>
              <div className="absolute bottom-8 right-8 w-12 h-12 bg-white/20 hover:bg-white/30 backdrop-blur-md rounded-full flex items-center justify-center group-hover:scale-105 transition-all shadow-sm">
                 <ChevronRight className="h-6 w-6 text-white" />
              </div>
            </button>

            <button onClick={() => navigate('/competitive')} className="group text-left bg-white/80 backdrop-blur-xl border border-[#E2E8F0] p-6 md:p-10 rounded-[24px] md:rounded-[28px] shadow-[0_12px_40px_rgba(0,0,0,0.03)] hover:shadow-[0_20px_50px_rgba(0,0,0,0.06)] hover:-translate-y-1.5 transition-all duration-300 relative overflow-hidden flex flex-col justify-between min-h-[240px] md:min-h-[260px]">
              <div>
                <div className="h-16 w-16 bg-orange-50/80 border border-orange-100/80 rounded-full flex items-center justify-center mb-6 group-hover:bg-orange-500 group-hover:border-orange-500 transition-colors duration-300 shadow-sm group-hover:shadow-md group-hover:scale-110">
                  <FileText className="h-8 w-8 text-orange-500 group-hover:text-white transition-colors duration-300" />
                </div>
                <h2 className="text-[32px] font-extrabold text-slate-800 mb-3 tracking-tight group-hover:text-orange-600 transition-colors">Competitive Exams</h2>
                <p className="text-slate-500 font-medium text-[16px] max-w-[280px]">Access premium UPSC, MPSC, Banking, and SSC materials.</p>
              </div>
              <div className="absolute bottom-8 right-8 w-12 h-12 border border-slate-200 bg-slate-50 rounded-full flex items-center justify-center group-hover:bg-orange-50 group-hover:border-orange-100 group-hover:scale-105 transition-all shadow-sm">
                 <ChevronRight className="h-6 w-6 text-slate-400 group-hover:text-orange-500" />
              </div>
            </button>
          </div>
        </main>
      </div>
    );
  }

  // ==== TEACHER VIEW ====
  if (userProfile?.role === 'teacher') {
    return (
      <div className="flex-1 bg-[#F8FAFC] min-h-screen transition-colors font-sans relative">
        <div className="absolute top-0 left-0 w-full h-96 bg-gradient-to-b from-blue-50/80 to-transparent pointer-events-none"></div>
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-blue-300/10 rounded-full blur-[100px] pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-purple-300/10 rounded-full blur-[100px] pointer-events-none"></div>

        <Header 
          title={
            <div>
              <h2 className="text-[24px] md:text-[32px] font-extrabold text-slate-800 tracking-tight leading-tight whitespace-normal break-normal animate-in fade-in slide-in-from-left-[25px] duration-[500ms] delay-[100ms] fill-mode-both ease-out">
                Welcome back, Professor {userProfile.name ? userProfile.name.split(' ')[0] : ''}!
              </h2>
              <p className="text-slate-500 font-medium text-[15px] mt-1 animate-in fade-in slide-in-from-left-[25px] duration-[600ms] delay-[250ms] fill-mode-both ease-out">
                Continue inspiring your students.
              </p>
            </div>
          } 
        />
        <main className="p-6 md:p-10 max-w-7xl mx-auto relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
            <button onClick={() => navigate('/upload')} className="group text-left cursor-pointer bg-gradient-to-br from-[#2563EB] to-[#4F46E5] p-6 md:p-10 rounded-[24px] md:rounded-[28px] shadow-[0_25px_60px_rgba(37,99,235,0.25)] hover:shadow-[0_30px_70px_rgba(37,99,235,0.3)] hover:-translate-y-1.5 transition-all duration-300 relative overflow-hidden flex flex-col justify-between min-h-[240px] md:min-h-[260px]">
              <div className="absolute bottom-0 right-0 w-80 h-80 bg-white/10 rounded-full blur-3xl -mr-20 -mb-20 group-hover:bg-white/20 transition-colors duration-500"></div>
              <div>
                <div className="h-16 w-16 bg-white/20 backdrop-blur-md border border-white/20 rounded-full flex items-center justify-center mb-6 shadow-inner group-hover:scale-110 transition-transform duration-300">
                  <FileText className="h-8 w-8 text-white drop-shadow-md" />
                </div>
                <h2 className="text-[32px] font-extrabold mb-3 text-white tracking-tight relative z-10">Upload Material</h2>
                <p className="text-blue-100 font-medium text-[16px] relative z-10 max-w-[280px]">Share premium notes, PPTs, or videos with your classes.</p>
              </div>
              <div className="absolute bottom-8 right-8 w-12 h-12 bg-white/20 hover:bg-white/30 backdrop-blur-md rounded-full flex items-center justify-center group-hover:scale-105 transition-all shadow-sm">
                 <ChevronRight className="h-6 w-6 text-white" />
              </div>
            </button>

            <div className="bg-white/80 backdrop-blur-xl border border-[#E2E8F0] p-6 md:p-10 rounded-[24px] md:rounded-[28px] shadow-[0_12px_40px_rgba(0,0,0,0.03)] transition-all flex flex-col min-h-[240px] md:min-h-[260px] min-w-0">
              <div className="flex justify-between items-center mb-6 md:mb-8">
                <h2 className="text-lg md:text-xl font-extrabold text-slate-800 tracking-tight truncate pr-2">Recent Uploads</h2>
                <div className="bg-blue-50 px-3 py-1.5 md:px-4 md:py-2 rounded-full border border-blue-100 shadow-sm shrink-0">
                  <span className="text-[13px] font-extrabold text-blue-700 tracking-wider">Total: {stats.filesCount}</span>
                </div>
              </div>
              
              {recentActivities.length === 0 ? (
                <div className="text-center py-10 bg-slate-50/50 rounded-[20px] border border-dashed border-slate-200">
                  <p className="text-slate-500 font-medium text-[15px]">You haven't uploaded any materials yet.</p>
                </div>
              ) : (
                <div className="space-y-4 flex-1">
                  {recentActivities.map(activity => (
                    <div key={activity.id} className="group flex items-center justify-between gap-4 p-4 md:p-5 bg-white rounded-[16px] shadow-[0_4px_20px_rgba(0,0,0,0.03)] border border-slate-100 hover:-translate-y-1 hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:border-blue-100 hover:bg-blue-50/30 transition-all duration-300">
                      <div className="flex items-center gap-3 md:gap-5 flex-1 min-w-0">
                        <div className="h-10 w-10 md:h-12 md:w-12 shrink-0 bg-blue-50 rounded-full border border-blue-100 shadow-sm group-hover:bg-blue-500 group-hover:border-blue-500 flex items-center justify-center transition-colors duration-300">
                          <FileText className="h-4 w-4 md:h-5 md:w-5 text-blue-600 group-hover:text-white transition-colors duration-300" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-slate-800 text-[14px] md:text-[16px] leading-tight group-hover:text-blue-700 transition-colors break-words">{activity.name}</p>
                          <div className="flex flex-wrap items-center gap-1.5 md:gap-3 mt-1.5 text-[12px] md:text-[13px] font-medium text-slate-500">
                            <span className="whitespace-nowrap">{new Date(activity.timestamp).toLocaleDateString()}</span>
                            <span className="w-1 h-1 rounded-full bg-slate-300 shrink-0"></span>
                            <span className="truncate">{activity.type}</span>
                          </div>
                        </div>
                      </div>
                      <button onClick={() => navigate('/my-uploads')} className="shrink-0 h-8 md:h-9 px-4 md:px-5 flex items-center justify-center rounded-full bg-slate-50 border border-slate-200 text-slate-600 hover:text-white hover:border-blue-600 hover:bg-gradient-to-br hover:from-[#2563EB] hover:to-[#4F46E5] hover:shadow-md transition-all duration-300 text-[12px] md:text-[13px] font-bold">
                        View
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ==== ADMIN VIEW ====
  return (
    <div className="flex-1 bg-[#F8FAFC] min-h-screen transition-colors font-sans">
      <Header title="Admin Analytics Dashboard" />
      <main className="p-6 md:p-8 max-w-7xl mx-auto">
        {isFirebaseDemo && (
          <div className="mb-8 rounded-[20px] border border-blue-200 bg-blue-50/80 backdrop-blur-sm p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm shadow-blue-500/5">
            <div>
              <h3 className="font-extrabold text-blue-900 text-lg">Running in Local Testing Mode</h3>
              <p className="text-[14px] font-medium text-blue-700/80 mt-1">
                Analytics and trends are simulated securely in your browser cache.
              </p>
            </div>
            <span className="px-4 py-2 bg-blue-600 text-white text-[12px] font-bold rounded-full uppercase tracking-widest shadow-lg shadow-blue-500/20 whitespace-nowrap">Demo Mode Active</span>
          </div>
        )}
        <React.Suspense fallback={
          <div className="p-12 text-center">
            <div className="w-10 h-10 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-slate-500 font-bold">Loading Premium Analytics...</p>
          </div>
        }>
          <AdminAnalytics />
        </React.Suspense>
      </main>
    </div>
  );
}
