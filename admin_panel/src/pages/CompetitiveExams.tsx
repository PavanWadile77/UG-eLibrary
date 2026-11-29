import React, { useState, useEffect, useMemo } from 'react';
import Header from '../components/Header';
import { Target, FileText, ChevronRight, Lock, BookOpen, Download, Eye, PlayCircle, Loader2, Library, User, Clock, Search, Filter, TrendingUp, Calendar, ArrowRight, LayoutGrid, Book, CheckCircle, Video } from 'lucide-react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db, isFirebaseDemo } from '../firebase';

const MATERIAL_TYPES = [
  'All Types', 'Notes', 'Books', 'PDFs', 'Previous Papers', 'Question Banks', 
  'Practice Sets', 'Video Lectures', 'Syllabus', 'MCQs', 'Mock Tests', 
  'Current Affairs', 'Handwritten Notes', 'Important Questions'
];

export default function CompetitiveExams() {
  const EXAM_NAMES = [
    'UPSC', 'MPSC', 'SSC', 'Banking', 'Railway', 'Defence',
    'Police Bharti', 'Talathi', 'Forest', 'ZP Bharti', 'Teaching Exams',
    'CET', 'JEE', 'NEET', 'GATE', 'CAT', 'CLAT', 'CA / CS / CMA',
    'NDA', 'CDS', 'AFCAT', 'Agniveer', 'RRB ALP', 'RRB NTPC',
    'Group C', 'Group D', 'Gram Sevak', 'Panchayat Raj', 'Excise',
    'Customs', 'Income Tax', 'LIC', 'ESIC', 'EPFO', 'IBPS', 'SBI', 'RBI',
    'Maharashtra Government Exams', 'Central Government Exams', 'State PSC', 'Other'
  ];

  const POPULAR_EXAMS = ['UPSC', 'MPSC', 'SSC', 'Banking', 'Railway', 'Defence'];

  const [selectedExam, setSelectedExam] = useState<string | null>(null);
  const [allMaterials, setAllMaterials] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Detail page filters
  const [filterType, setFilterType] = useState('All Types');

  // Landing page filters
  const [searchQuery, setSearchQuery] = useState('');
  const [landingFilterType, setLandingFilterType] = useState('All Types');
  const [sortBy, setSortBy] = useState('Sort By: Recent');

  useEffect(() => {
    async function fetchMaterials() {
      try {
        if (isFirebaseDemo) {
          const stored = localStorage.getItem('demo_resources');
          if (stored) {
            const list = JSON.parse(stored);
            setAllMaterials(list.filter((r: any) => r.isCompetitive === true));
          }
          setLoading(false);
        } else {
          const q = query(collection(db, 'resources'), where('isCompetitive', '==', true));
          const unsubscribe = onSnapshot(q, (snap) => {
            const list = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setAllMaterials(list);
            setLoading(false);
          }, (err) => {
            console.error("Failed to load competitive materials", err);
            setLoading(false);
          });
          return unsubscribe;
        }
      } catch (err) {
        console.error("Failed to fetch", err);
        setLoading(false);
      }
    }
    const unsub = fetchMaterials();
    return () => {
      unsub.then(u => { if (typeof u === 'function') u(); });
    };
  }, []);

  // Detail Page resources
  const detailResources = useMemo(() => {
    let filtered = allMaterials.filter(r => r.examCategory === selectedExam);
    if (filterType !== 'All Types') {
      filtered = filtered.filter(r => r.type === filterType);
    }
    return filtered;
  }, [allMaterials, selectedExam, filterType]);

  // Landing Page Quick Stats
  const stats = useMemo(() => {
    let notes = 0, books = 0, previousPapers = 0, mcqs = 0, videos = 0;
    allMaterials.forEach(r => {
      if (r.type === 'Notes') notes++;
      if (r.type === 'Books') books++;
      if (r.type === 'Previous Papers') previousPapers++;
      if (r.type === 'MCQs') mcqs++;
      if (r.type === 'Video Lectures' || r.type === 'Video Links') videos++;
    });
    return { notes, books, previousPapers, mcqs, videos };
  }, [allMaterials]);

  // Exam Counts Map
  const examCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    allMaterials.forEach(r => {
      if (r.examCategory) {
        counts[r.examCategory] = (counts[r.examCategory] || 0) + 1;
      }
    });
    return counts;
  }, [allMaterials]);

  const recentMaterials = useMemo(() => {
    let filtered = [...allMaterials];
    if (landingFilterType !== 'All Types') {
      filtered = filtered.filter(r => r.type === landingFilterType);
    }
    // Simple reverse to show newest first, assuming append order
    return filtered.reverse().slice(0, 6);
  }, [allMaterials, landingFilterType]);

  const filteredExams = useMemo(() => {
    return EXAM_NAMES.filter(ex => ex.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [searchQuery]);

  const handleAction = (url: string) => {
    if (!url || !url.trim()) {
      alert("Link not available");
      return;
    }
    window.open(url, '_blank');
  };

  const renderResourceCard = (resource: any, idx: number) => {
    const linkUrl = resource.fileUrl || resource.url || '';
    return (
      <div 
        key={resource.id} 
        onClick={() => handleAction(linkUrl)} 
        className="bg-white rounded-[20px] border border-slate-100 shadow-[0_2px_12px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_30px_rgba(37,99,235,0.08)] transition-all duration-300 group flex flex-col overflow-hidden cursor-pointer hover:-translate-y-1 relative"
        style={{ animation: `fadeIn 0.4s ease-out ${(idx % 10) * 0.05}s both` }}
      >
        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 rounded-full blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
        
        <div className="p-6 pb-5 flex-1 relative z-10">
          <div className="flex justify-between items-start mb-5">
            <span className="inline-flex items-center px-3 py-1.5 rounded-full text-[12px] font-extrabold tracking-wide uppercase bg-blue-50 text-blue-700 shadow-sm border border-blue-100/50">
              {resource.type === 'Video Lectures' || resource.type === 'Video Links' ? <PlayCircle className="w-3.5 h-3.5 mr-1.5" /> : <FileText className="w-3.5 h-3.5 mr-1.5" />}
              {resource.type}
            </span>
            {resource.examCategory && (
              <span className="text-[11px] font-bold text-slate-400 bg-slate-50 px-2.5 py-1 rounded-md border border-slate-100">
                {resource.examCategory}
              </span>
            )}
          </div>
          <h3 className="font-extrabold text-slate-900 text-[18px] leading-[1.3] mb-4 group-hover:text-blue-600 transition-colors line-clamp-2">
            {resource.title || resource.name}
          </h3>
          <div className="space-y-2.5">
            <p className="flex items-center text-[13px] font-medium text-slate-500">
              <span className="w-6 flex justify-center"><User className="w-[15px] h-[15px] text-slate-400" /></span>
              <span className="truncate">By {resource.uploadedByName || 'Teacher'}</span>
            </p>
            <p className="flex items-center text-[13px] font-medium text-slate-400">
              <span className="w-6 flex justify-center"><Clock className="w-[14px] h-[14px] text-slate-300" /></span>
              <span>Recently added</span>
            </p>
          </div>
        </div>
        
        <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-100/80 flex items-center justify-between relative z-10 group-hover:bg-slate-50 transition-colors">
          <div className="flex gap-4 text-[13px] font-bold text-slate-400">
            <span className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-md shadow-sm border border-slate-100"><Eye className="h-3.5 w-3.5" /> {resource.views || 0}</span>
            <span className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-md shadow-sm border border-slate-100"><Download className="h-3.5 w-3.5" /> {resource.downloads || 0}</span>
          </div>
          <div className="flex gap-2 relative z-20">
            <button 
              onClick={(e) => { e.stopPropagation(); handleAction(linkUrl); }}
              className="h-10 w-10 flex items-center justify-center text-slate-500 bg-white border border-slate-200 hover:border-blue-200 hover:text-blue-600 hover:bg-blue-50 hover:shadow-md hover:shadow-blue-500/10 rounded-full transition-all duration-300"
              title="Preview"
            >
              {resource.type === 'Video Lectures' || resource.type === 'Video Links' ? <PlayCircle className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 bg-[#F8FAFC] min-h-screen font-sans selection:bg-blue-100">
      <Header title="Competitive Exams Library" />

      <main className="p-6 md:p-8 max-w-7xl mx-auto">
        
        {!selectedExam ? (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            
            {/* HERO SECTION */}
            <div className="bg-gradient-to-br from-[#0F172A] to-[#1E293B] rounded-[32px] p-8 md:p-12 relative overflow-hidden mb-8 shadow-xl">
              <div className="absolute right-0 top-0 w-[500px] h-[500px] bg-blue-500/20 rounded-full blur-[80px] -mr-40 -mt-40 pointer-events-none"></div>
              <div className="absolute left-0 bottom-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-[60px] -ml-20 -mb-20 pointer-events-none"></div>
              
              <h1 className="text-3xl md:text-5xl font-extrabold text-white tracking-tight relative z-10 mb-5 flex items-center gap-4">
                <Target className="h-10 w-10 md:h-12 md:w-12 text-blue-400" />
                Competitive Exams Library
              </h1>
              <p className="text-slate-300 font-medium text-[16px] md:text-[18px] max-w-2xl relative z-10 mb-10 leading-relaxed">
                Access notes, books, previous papers, question banks, mock tests and video lectures for all major competitive exams.
              </p>
              
              <div className="relative max-w-2xl z-10 group">
                <Search className="absolute left-5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 group-focus-within:text-blue-400 transition-colors" />
                <input 
                  type="text"
                  placeholder="Search exams..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-white/10 backdrop-blur-md border border-white/20 text-white placeholder-slate-400 rounded-full px-6 py-4 pl-14 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/15 transition-all font-bold text-[16px] shadow-lg"
                />
              </div>
            </div>

            {/* TOP FILTERS */}
            <div className="flex flex-wrap items-center gap-3 mb-12">
              <select 
                value={landingFilterType}
                onChange={(e) => setLandingFilterType(e.target.value)}
                className="bg-white border border-slate-200 text-slate-700 font-bold px-5 py-2.5 rounded-full hover:bg-slate-50 transition-colors shadow-sm outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer text-[14px]"
              >
                {MATERIAL_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              <select 
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-white border border-slate-200 text-slate-700 font-bold px-5 py-2.5 rounded-full hover:bg-slate-50 transition-colors shadow-sm outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer text-[14px]"
              >
                <option>Sort By: Recent</option>
                <option>Sort By: Popular</option>
                <option>Sort By: A-Z</option>
              </select>
              <button className="flex items-center gap-2 bg-white border border-slate-200 text-slate-700 font-bold px-5 py-2.5 rounded-full hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 transition-all shadow-sm text-[14px]">
                <Clock className="w-4 h-4" /> Recently Updated
              </button>
            </div>

            {/* QUICK STATS */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-12">
              {[
                { icon: FileText, label: 'Notes', count: stats.notes, color: 'text-blue-600', bg: 'bg-blue-50' },
                { icon: Book, label: 'Books', count: stats.books, color: 'text-emerald-600', bg: 'bg-emerald-50' },
                { icon: Clock, label: 'Previous Papers', count: stats.previousPapers, color: 'text-orange-600', bg: 'bg-orange-50' },
                { icon: CheckCircle, label: 'MCQs', count: stats.mcqs, color: 'text-purple-600', bg: 'bg-purple-50' },
                { icon: Video, label: 'Videos', count: stats.videos, color: 'text-rose-600', bg: 'bg-rose-50' }
              ].map(stat => (
                <div key={stat.label} className="bg-white rounded-[24px] p-6 border border-slate-100 shadow-sm flex flex-col items-center justify-center text-center hover:shadow-md hover:-translate-y-1 transition-all duration-300 group">
                  <div className={`w-14 h-14 rounded-full ${stat.bg} ${stat.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300`}>
                    <stat.icon className="w-7 h-7" />
                  </div>
                  <span className="text-3xl font-black text-slate-800 mb-1">{stat.count}</span>
                  <span className="text-[13px] font-bold text-slate-500 uppercase tracking-wider">{stat.label}</span>
                </div>
              ))}
            </div>

            {/* POPULAR EXAMS */}
            <div className="mb-12">
              <h3 className="text-[22px] font-extrabold text-slate-800 tracking-tight flex items-center gap-2.5 mb-6">
                <span className="text-2xl">⭐</span> Popular Exams
              </h3>
              <div className="flex gap-4 overflow-x-auto pb-6 -mx-6 px-6 md:mx-0 md:px-0 hide-scrollbar snap-x">
                {POPULAR_EXAMS.map(exam => (
                  <button 
                    key={exam}
                    onClick={() => setSelectedExam(exam)}
                    className="min-w-[180px] flex-shrink-0 bg-white border border-slate-100 rounded-[24px] p-6 text-left hover:border-blue-300 hover:shadow-xl hover:shadow-blue-500/10 transition-all snap-start group relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 rounded-full blur-xl opacity-0 group-hover:opacity-100 transition-opacity"></div>
                    <div className="w-12 h-12 rounded-2xl bg-slate-50 text-slate-600 flex items-center justify-center mb-5 group-hover:bg-blue-600 group-hover:text-white transition-colors shadow-sm">
                      <Target className="w-6 h-6" />
                    </div>
                    <h4 className="font-extrabold text-slate-800 text-[19px] mb-1.5">{exam}</h4>
                    <p className="text-[13px] font-bold text-slate-400">{examCounts[exam] || 0} Materials</p>
                  </button>
                ))}
              </div>
            </div>

            {/* ALL EXAMS */}
            <div className="mb-16">
              <h3 className="text-[22px] font-extrabold text-slate-800 tracking-tight flex items-center gap-2.5 mb-6">
                <LayoutGrid className="w-6 h-6 text-slate-400" />
                All Exams
              </h3>
              
              {filteredExams.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-[24px] border border-slate-100 shadow-sm">
                  <p className="text-slate-500 font-bold">No exams found matching "{searchQuery}"</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {filteredExams.map(exam => (
                    <button 
                      key={exam}
                      onClick={() => setSelectedExam(exam)}
                      className="bg-white border border-slate-100 rounded-[20px] p-4 flex items-center gap-4 hover:border-blue-200 hover:shadow-lg hover:shadow-blue-500/5 transition-all duration-300 group text-left relative overflow-hidden"
                    >
                      <div className="w-12 h-12 rounded-xl bg-slate-50 text-slate-500 flex items-center justify-center group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors shrink-0">
                        <BookOpen className="w-6 h-6" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-extrabold text-slate-800 truncate text-[16px] group-hover:text-blue-700 transition-colors">{exam}</h4>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[12px] font-bold text-slate-400">{examCounts[exam] || 0} Materials</span>
                          <span className="w-1 h-1 rounded-full bg-slate-200"></span>
                          <span className="text-[12px] font-bold text-slate-400 truncate">Updated Today</span>
                        </div>
                      </div>
                      <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-blue-600 group-hover:text-white transition-colors shrink-0">
                        <ChevronRight className="w-4 h-4" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* RECENT MATERIALS */}
            {recentMaterials.length > 0 && (
              <div className="mb-8">
                <h3 className="text-[22px] font-extrabold text-slate-800 tracking-tight flex items-center gap-2.5 mb-6">
                  <TrendingUp className="w-6 h-6 text-slate-400" />
                  Recently Added
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {recentMaterials.map((resource, idx) => renderResourceCard(resource, idx))}
                </div>
              </div>
            )}
            
          </div>
        ) : (
          <div className="animate-in fade-in slide-in-from-right-8 duration-500">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 bg-white p-6 rounded-[24px] border border-slate-100 shadow-[0_4px_24px_rgba(0,0,0,0.04)]">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <button 
                  onClick={() => setSelectedExam(null)}
                  className="group text-slate-500 hover:text-slate-800 font-bold bg-slate-50 hover:bg-slate-100 px-5 py-2.5 rounded-full border border-slate-200 transition-all duration-300 flex items-center shrink-0 w-fit"
                >
                  <ChevronRight className="mr-1.5 h-4 w-4 rotate-180 transition-transform group-hover:-translate-x-1" />
                  Back to Dashboard
                </button>
                <div className="h-8 w-[1px] bg-slate-200 hidden sm:block mx-2"></div>
                <h2 className="text-2xl font-extrabold text-slate-800 tracking-tight flex items-center">
                  <Target className="h-6 w-6 mr-3 text-blue-500" />
                  {selectedExam} Study Material
                </h2>
              </div>
              
              <div className="flex items-center shrink-0">
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="border border-slate-200 rounded-[12px] px-4 py-2.5 text-[14px] font-bold bg-slate-50 text-slate-700 outline-none hover:border-blue-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all cursor-pointer shadow-sm min-w-[160px]"
                >
                  {MATERIAL_TYPES.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>
            </div>

            {loading ? (
              <div className="flex justify-center items-center py-32 bg-white rounded-[24px] border border-slate-100 shadow-sm">
                <div className="flex flex-col items-center">
                  <div className="w-12 h-12 border-4 border-blue-100 border-t-blue-500 rounded-full animate-spin mb-4"></div>
                  <p className="font-bold text-slate-500">Loading premium materials...</p>
                </div>
              </div>
            ) : detailResources.length === 0 ? (
              <div className="text-center py-24 bg-white rounded-[24px] border border-slate-200 border-dashed shadow-sm mt-6">
                <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-5 shadow-inner">
                  <BookOpen className="h-10 w-10 text-slate-400" />
                </div>
                <h3 className="text-[20px] font-extrabold text-slate-800 tracking-tight">No resources found</h3>
                <p className="text-[15px] text-slate-500 mt-2 font-medium">No {selectedExam} materials are available at this moment.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {detailResources.map((resource, idx) => renderResourceCard(resource, idx))}
              </div>
            )}
          </div>
        )}

      </main>
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .hide-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .hide-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}} />
    </div>
  );
}
