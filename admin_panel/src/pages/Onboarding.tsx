import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, db, isFirebaseDemo } from '../firebase';
import { doc, setDoc } from 'firebase/firestore';
import { School, User, Target, BookOpen, ChevronRight, Code, Monitor, Cpu, Wifi, Zap, Settings, Building2, ArrowRight } from 'lucide-react';
import SearchableCollegeDropdown, { College } from '../components/SearchableCollegeDropdown';
import { getBranchDisplayInfo, DEFAULT_BRANCHES, getCollegeBranches, getPharmacyBranches, getPolytechnicBranches, getBCABranches } from '../utils/branchUtils';
import { POLYTECHNIC_SEMESTERS } from '../constants';

const getBranchStyle = (name: string, short: string) => {
  const n = (short || name).toUpperCase();
  if (n.includes('CSE') || n.includes('COMPUTER SCIENCE')) return {
    bg: 'bg-blue-50/50', border: 'border-blue-100', hoverBorder: 'hover:border-blue-300', text: 'text-blue-900', iconBg: 'bg-blue-100', iconText: 'text-blue-600', Icon: Code, arrowText: 'text-blue-500', focusRing: 'ring-blue-500/20'
  };
  if (n.includes('IT') || n.includes('INFORMATION TECHNOLOGY')) return {
    bg: 'bg-purple-50/50', border: 'border-purple-100', hoverBorder: 'hover:border-purple-300', text: 'text-purple-900', iconBg: 'bg-purple-100', iconText: 'text-purple-600', Icon: Monitor, arrowText: 'text-purple-500', focusRing: 'ring-purple-500/20'
  };
  if (n.includes('AI & ML') || n.includes('MACHINE LEARNING')) return {
    bg: 'bg-orange-50/50', border: 'border-orange-100', hoverBorder: 'hover:border-orange-300', text: 'text-orange-900', iconBg: 'bg-orange-100', iconText: 'text-orange-600', Icon: Cpu, arrowText: 'text-orange-500', focusRing: 'ring-orange-500/20'
  };
  if (n.includes('AI & DS') || n.includes('DATA SCIENCE')) return {
    bg: 'bg-pink-50/50', border: 'border-pink-100', hoverBorder: 'hover:border-pink-300', text: 'text-pink-900', iconBg: 'bg-pink-100', iconText: 'text-pink-600', Icon: Target, arrowText: 'text-pink-500', focusRing: 'ring-pink-500/20'
  };
  if (n.includes('ENTC') || n.includes('ELECTRONICS') || n.includes('TELECOMMUNICATION')) return {
    bg: 'bg-emerald-50/50', border: 'border-emerald-100', hoverBorder: 'hover:border-emerald-300', text: 'text-emerald-900', iconBg: 'bg-emerald-100', iconText: 'text-emerald-600', Icon: Wifi, arrowText: 'text-emerald-500', focusRing: 'ring-emerald-500/20'
  };
  if (n.includes('ELECTRICAL')) return {
    bg: 'bg-yellow-50/50', border: 'border-yellow-100', hoverBorder: 'hover:border-yellow-300', text: 'text-yellow-900', iconBg: 'bg-yellow-100', iconText: 'text-yellow-600', Icon: Zap, arrowText: 'text-yellow-500', focusRing: 'ring-yellow-500/20'
  };
  if (n.includes('MECHANICAL')) return {
    bg: 'bg-rose-50/50', border: 'border-rose-100', hoverBorder: 'hover:border-rose-300', text: 'text-rose-900', iconBg: 'bg-rose-100', iconText: 'text-rose-600', Icon: Settings, arrowText: 'text-rose-500', focusRing: 'ring-rose-500/20'
  };
  if (n.includes('CIVIL')) return {
    bg: 'bg-cyan-50/50', border: 'border-cyan-100', hoverBorder: 'hover:border-cyan-300', text: 'text-cyan-900', iconBg: 'bg-cyan-100', iconText: 'text-cyan-600', Icon: Building2, arrowText: 'text-cyan-500', focusRing: 'ring-cyan-500/20'
  };
  if (n.includes('COMPUTER ENGINEERING')) return {
    bg: 'bg-indigo-50/50', border: 'border-indigo-100', hoverBorder: 'hover:border-indigo-300', text: 'text-indigo-900', iconBg: 'bg-indigo-100', iconText: 'text-indigo-600', Icon: Code, arrowText: 'text-indigo-500', focusRing: 'ring-indigo-500/20'
  };
  
  // Default
  return {
    bg: 'bg-slate-50/50', border: 'border-slate-100', hoverBorder: 'hover:border-slate-300', text: 'text-slate-800', iconBg: 'bg-slate-100', iconText: 'text-slate-600', Icon: BookOpen, arrowText: 'text-slate-400', focusRing: 'ring-slate-500/20'
  };
};

export default function Onboarding() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Selections
  const [role, setRole] = useState<'student' | 'teacher' | ''>('');
  const goal = 'higher_ed';
  const [selectedCollege, setSelectedCollege] = useState<College | null>(null);
  const [branch, setBranch] = useState('');
  const [semester, setSemester] = useState('');
  const [branchSearch, setBranchSearch] = useState('');
  const [examInterests, setExamInterests] = useState<string[]>([]);
  const [educationCategory, setEducationCategory] = useState<'Engineering' | 'Pharmacy' | 'Polytechnic' | 'B.Sc. Nursing' | 'BCA'>('Engineering');

  const defaultBranches = [
    'Computer Engineering', 'Information Technology', 'AI & DS', 'AI & ML',
    'Mechanical Engineering', 'Civil Engineering', 'Electrical Engineering',
    'Electronics & Telecommunication', 'Chemical Engineering', 'Pharmacy', 
    'Computer Science and Engineering', 'Electronics and Computer Engineering', 'Data Science', 'Other',
    'Instrumentation', 'Automobile Engineering', 'MBA', 'MCA',
    'Diploma Branches', 'BSc', 'BCom', 'BA', 'MTech', 'Polytechnic Programs', 'Other Courses'
  ];

  const competitiveExamsList = ['UPSC', 'MPSC', 'SSC', 'Banking', 'Railway', 'Defence'];

  const handleSaveProfile = async () => {
    setLoading(true);
    setError('');
    
    try {
      const user = auth?.currentUser;
      if (!user && !isFirebaseDemo) {
        throw new Error('No authenticated user found');
      }

      const uid = isFirebaseDemo ? 'demo_user' : user!.uid;
      const email = isFirebaseDemo ? 'user@demo.com' : user!.email;
      const name = isFirebaseDemo ? 'Demo User' : (user!.displayName || user!.email?.split('@')[0] || 'UG eLibrary User');

      const profileData = {
        userId: uid,
        name: name,
        email: email,
        role: role,
        collegeName: goal === 'higher_ed' && selectedCollege ? selectedCollege.name : null,
        dteCode: goal === 'higher_ed' && selectedCollege ? selectedCollege.dteCode : null,
        branch: goal === 'higher_ed' ? branch : null,
        semester: goal === 'higher_ed' ? (semester || 'Sem 1') : null,
        educationCategory: goal === 'higher_ed' ? educationCategory : null,
        competitiveInterests: examInterests,
        status: role === 'teacher' ? 'pending_approval' : 'active',
        approved: role === 'teacher' ? false : true,
        createdAt: new Date().toISOString()
      };

      console.log('before save');
      if (isFirebaseDemo) {
        localStorage.setItem('demo_user_profile', JSON.stringify(profileData));
        console.log('after localStorage save');
        await new Promise(resolve => setTimeout(resolve, 800));
        console.log('before navigate');
        navigate('/');
        window.location.reload();
        console.log('after navigate');
      } else {
        await setDoc(doc(db, 'users', uid), profileData, { merge: true });
        console.log('after Firestore save');
        console.log('before navigate');
        navigate('/');
        window.location.reload();
        console.log('after navigate');
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to save profile. Please try again.');
      setLoading(false);
    }
  };

  const nextStep = () => {
    if (step === 1 && !role) return;
    if (step === 2 && !selectedCollege) return;
    if (step === 3) {
      if (!branch) return;
      if (educationCategory === 'Polytechnic' && !semester) return;
      handleSaveProfile();
      return;
    }

    if (step === 4) {
      handleSaveProfile();
      return;
    }

    setStep(s => s + 1);
  };

  const toggleExam = (exam: string) => {
    setExamInterests(prev => 
      prev.includes(exam) ? prev.filter(e => e !== exam) : [...prev, exam]
    );
  };

  const availableBranches = selectedCollege
    ? (educationCategory === 'Pharmacy' 
        ? getPharmacyBranches(selectedCollege.dteCode).map(b => b.name)
        : (educationCategory === 'Polytechnic' ? getPolytechnicBranches(selectedCollege.dteCode).map(b => b.branchName) 
        : (educationCategory === 'BCA' ? getBCABranches(selectedCollege.dteCode).map(b => b.name)
        : getCollegeBranches(selectedCollege.dteCode))))
    : [];

  const processedBranches = availableBranches
    .map(b => {
      const info = getBranchDisplayInfo(b);
      return { ...info, original: b };
    })
    .filter(b => b.name.toLowerCase().includes(branchSearch.toLowerCase()) || b.short.toLowerCase().includes(branchSearch.toLowerCase()))
    .sort((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank;
      return a.name.localeCompare(b.name);
    });

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-gradient-to-br from-[#F8FAFC] to-[#EEF4FF] py-4 sm:py-8 lg:py-12 px-4 sm:px-6 lg:px-8 font-sans selection:bg-[#2563EB]/20 relative overflow-hidden">
      
      {/* Background decoration */}
      <div className="absolute top-[-10%] right-[-5%] w-[600px] h-[600px] bg-[#3B82F6]/[0.06] rounded-full blur-[120px] pointer-events-none hidden sm:block"></div>
      <div className="absolute bottom-[-10%] left-[-5%] w-[600px] h-[600px] bg-[#2563EB]/[0.05] rounded-full blur-[120px] pointer-events-none hidden sm:block"></div>

      <div className="w-full max-w-3xl bg-white rounded-[20px] lg:rounded-[28px] shadow-[0_10px_40px_rgba(15,23,42,0.08)] lg:shadow-[0_20px_60px_rgba(15,23,42,0.10)] border border-[#E2E8F0] overflow-hidden relative z-10 transition-all duration-200 flex flex-col max-h-[96dvh] lg:max-h-none">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0F172A] to-[#1E3A8A] px-6 sm:px-8 lg:px-10 py-8 lg:py-10 flex items-center justify-between relative overflow-hidden shrink-0">
          <div className="absolute top-0 right-0 w-72 h-72 bg-gradient-to-bl from-[#3B82F6]/30 to-transparent rounded-full blur-3xl -mr-24 -mt-24 pointer-events-none"></div>
          <div className="relative z-10">
            <h2 className="text-[28px] sm:text-[36px] lg:text-[48px] font-bold text-white tracking-tight leading-tight">Complete Your Profile</h2>
            <p className="text-slate-300 font-medium mt-1 lg:mt-2 text-[14px] lg:text-[16px]">Personalize your UG eLibrary experience</p>
          </div>
          <div className="relative z-10 h-12 w-12 lg:h-16 lg:w-16 rounded-full bg-white/10 hidden sm:flex items-center justify-center border border-white/20 backdrop-blur-md shadow-[0_8px_32px_rgba(255,255,255,0.1)] shrink-0">
            <School className="h-6 w-6 lg:h-8 lg:w-8 text-white drop-shadow-md" />
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-[6px] w-full bg-slate-100 overflow-hidden shrink-0">
          <div 
            className="h-full bg-gradient-to-r from-[#2563EB] to-[#22D3EE] transition-all duration-700 ease-in-out relative rounded-r-full shadow-[0_0_12px_rgba(37,99,235,0.6)]" 
            style={{ width: `${(step / 4) * 100}%` }}
          >
            <div className="absolute top-0 right-0 bottom-0 w-20 bg-gradient-to-r from-transparent to-white/40"></div>
          </div>
        </div>

        <div className="p-5 sm:p-8 lg:p-10 relative min-h-0 lg:min-h-[450px] flex flex-col flex-1 overflow-y-auto custom-scrollbar">
          {error && (
            <div className="mb-6 lg:mb-8 rounded-[16px] bg-red-50 p-4 text-[14px] lg:text-[16px] font-semibold text-red-600 border border-red-100 flex items-center gap-3 shadow-sm shrink-0">
              <div className="w-2 h-2 rounded-full bg-red-500 shrink-0"></div> {error}
            </div>
          )}

          {/* STEP 1: ROLE */}
          {step === 1 && (
            <div className="animate-in fade-in slide-in-from-right-8 duration-250 flex-1 flex flex-col">
              <h3 className="text-[24px] lg:text-[28px] font-bold text-slate-800 mb-6 lg:mb-8 tracking-tight text-center sm:text-left">Are you a Student or Teacher?</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 lg:gap-6 mt-auto sm:mt-0 mb-auto sm:mb-0">
                <button
                  onClick={() => setRole('student')}
                  className={`group flex flex-col items-center justify-center h-[140px] lg:h-[160px] rounded-[16px] border-[1.5px] transition-all duration-200 relative overflow-hidden ${
                    role === 'student' ? 'border-transparent shadow-[0_8px_30px_rgba(37,99,235,0.2)] bg-blue-50/50 sm:-translate-y-2' : 'border-[#E2E8F0] bg-white hover:border-[#2563EB]/40 hover:bg-slate-50 sm:hover:-translate-y-2 hover:shadow-[0_12px_30px_rgba(15,23,42,0.08)]'
                  }`}
                >
                  {role === 'student' && <div className="absolute inset-0 rounded-[16px] p-[1.5px] bg-gradient-to-br from-[#2563EB] to-[#22D3EE] pointer-events-none" style={{ mask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)", maskComposite: "exclude" }}></div>}
                  {role === 'student' && <div className="absolute top-3 right-3 lg:top-4 lg:right-4 text-[#2563EB] animate-in zoom-in duration-200"><svg className="w-5 h-5 lg:w-6 lg:h-6 drop-shadow-sm" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg></div>}
                  <div className={`p-3 lg:p-4 rounded-full mb-3 lg:mb-4 transition-colors duration-200 ${role === 'student' ? 'bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white shadow-md' : 'bg-slate-50 text-slate-400 group-hover:bg-blue-50 group-hover:text-[#2563EB]'}`}>
                    <User className="h-7 w-7 lg:h-8 lg:w-8" />
                  </div>
                  <span className={`font-bold text-[15px] lg:text-[16px] tracking-wide ${role === 'student' ? 'text-slate-900' : 'text-slate-700'}`}>I am a Student</span>
                </button>
                <button
                  onClick={() => setRole('teacher')}
                  className={`group flex flex-col items-center justify-center h-[140px] lg:h-[160px] rounded-[16px] border-[1.5px] transition-all duration-200 relative overflow-hidden ${
                    role === 'teacher' ? 'border-transparent shadow-[0_8px_30px_rgba(37,99,235,0.2)] bg-blue-50/50 sm:-translate-y-2' : 'border-[#E2E8F0] bg-white hover:border-[#2563EB]/40 hover:bg-slate-50 sm:hover:-translate-y-2 hover:shadow-[0_12px_30px_rgba(15,23,42,0.08)]'
                  }`}
                >
                  {role === 'teacher' && <div className="absolute inset-0 rounded-[16px] p-[1.5px] bg-gradient-to-br from-[#2563EB] to-[#22D3EE] pointer-events-none" style={{ mask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)", maskComposite: "exclude" }}></div>}
                  {role === 'teacher' && <div className="absolute top-3 right-3 lg:top-4 lg:right-4 text-[#2563EB] animate-in zoom-in duration-200"><svg className="w-5 h-5 lg:w-6 lg:h-6 drop-shadow-sm" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg></div>}
                  <div className={`p-3 lg:p-4 rounded-full mb-3 lg:mb-4 transition-colors duration-200 ${role === 'teacher' ? 'bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white shadow-md' : 'bg-slate-50 text-slate-400 group-hover:bg-blue-50 group-hover:text-[#2563EB]'}`}>
                    <BookOpen className="h-7 w-7 lg:h-8 lg:w-8" />
                  </div>
                  <span className={`font-bold text-[15px] lg:text-[16px] tracking-wide ${role === 'teacher' ? 'text-slate-900' : 'text-slate-700'}`}>I am a Teacher</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: COLLEGE SELECTION */}
          {step === 2 && (
            <div className="animate-in fade-in slide-in-from-right-8 duration-250 flex flex-col flex-1">
              <h3 className="text-[24px] lg:text-[28px] font-bold text-slate-800 mb-5 lg:mb-6 tracking-tight text-center sm:text-left">Select your College</h3>
              
              <div className="mb-6 relative z-40">
                <label className="block text-[15px] font-medium text-[#6B7280] dark:text-slate-400 mb-2">Education Category</label>
                <div className="relative">
                  <select
                    value={educationCategory}
                    onChange={(e) => {
                      setEducationCategory(e.target.value as any);
                      setSelectedCollege(null);
                      setBranch('');
                    }}
                    className="w-full h-[56px] border border-[#E5E7EB] bg-white text-slate-800 rounded-[16px] px-4 text-[16px] outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all font-medium hover:border-slate-300 shadow-sm appearance-none cursor-pointer"
                  >
                    <option value="Engineering">Engineering / B.Tech</option>
                    <option value="Pharmacy">Pharmacy</option>
                    <option value="Polytechnic">Polytechnic / Diploma</option>
                    <option value="B.Sc. Nursing">B.Sc. Nursing</option>
                    <option value="BCA">BCA</option>
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-slate-400">
                    <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                  </div>
                </div>
              </div>

              <div className="font-medium relative z-30">
                <label className="block text-[15px] font-medium text-[#6B7280] dark:text-slate-400 mb-2">College / Institute</label>
                <SearchableCollegeDropdown 
                  value={selectedCollege ? selectedCollege.dteCode : ''}
                  educationCategory={educationCategory}
                  onChange={(c) => setSelectedCollege(c)}
                />
              </div>
              <div className="mt-6 lg:mt-8 p-4 lg:p-6 bg-blue-50/50 rounded-[16px] lg:rounded-[20px] border border-blue-100 flex flex-col sm:flex-row items-start gap-3 sm:gap-4">
                <div className="mt-1 bg-gradient-to-br from-[#2563EB] to-[#3B82F6] p-2 rounded-full shadow-md shrink-0"><School className="h-4 w-4 text-white" /></div>
                <p className="text-[13px] lg:text-[15px] font-normal text-slate-600 leading-relaxed">
                  Start typing your College Name or DTE Code to search the master database. 
                  Selecting your college ensures you receive the most relevant study material from your faculty.
                </p>
              </div>
            </div>
          )}

          {/* STEP 3: BRANCH SELECTION */}
          {step === 3 && (
            <div className="animate-in fade-in slide-in-from-right-8 duration-250 flex flex-col flex-1">
              <h3 className="text-[24px] lg:text-[28px] font-bold text-slate-800 mb-5 lg:mb-6 tracking-tight text-center sm:text-left shrink-0">Select your Branch / Department</h3>
              
              <div className="mb-4 lg:mb-6 shrink-0">
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                  </div>
                  <input
                    type="text"
                    placeholder="Search Branch..."
                    value={branchSearch}
                    onChange={(e) => setBranchSearch(e.target.value)}
                    className="w-full pl-11 pr-4 py-3 lg:py-3.5 bg-white border-[1.5px] border-[#E2E8F0] rounded-[16px] text-[15px] lg:text-[16px] font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#2563EB] focus:ring-4 focus:ring-[#2563EB]/10 transition-all shadow-sm"
                  />
                </div>
              </div>

              {selectedCollege?.branches && (
                <div className="mb-4 lg:mb-6 text-[13px] lg:text-[15px] font-medium text-blue-700 bg-blue-50/50 p-4 lg:p-5 rounded-[16px] border border-blue-100 flex items-start sm:items-center gap-3 lg:gap-4 shrink-0">
                  <div className="w-2.5 h-2.5 rounded-full bg-[#2563EB] shadow-[0_0_8px_rgba(37,99,235,0.6)] animate-pulse shrink-0 mt-1.5 sm:mt-0"></div>
                  <span className="leading-snug">Showing available branches for <b className="font-bold ml-1 text-[#1E3A8A]">{selectedCollege.name}</b></span>
                </div>
              )}
              <div className="flex-1 overflow-y-auto pr-2 lg:pr-3 grid grid-cols-1 md:grid-cols-2 gap-3 lg:gap-4 custom-scrollbar group/scroll pb-4 content-start">
                {processedBranches.length === 0 ? (
                  <div className="col-span-1 md:col-span-2 py-8 text-center text-slate-500 font-medium text-[14px] lg:text-[16px]">
                    {availableBranches.length === 0 
                      ? "No branch data available for this college."
                      : "No branches match your search."}
                  </div>
                ) : (
                  processedBranches.map((pb) => {
                    const b = pb.original;
                    const style = getBranchStyle(pb.name, pb.short);
                    return (
                      <button
                        key={b}
                        onClick={() => setBranch(b)}
                        className={`w-full text-left p-3 lg:p-4 h-[90px] lg:h-[100px] rounded-[18px] lg:rounded-[20px] border-[1px] transition-all duration-300 relative overflow-hidden flex items-center justify-between group outline-none ${
                          branch === b 
                            ? `${style.bg} ${style.border} ring-4 ${style.focusRing} shadow-[0_8px_24px_rgba(0,0,0,0.06)] md:-translate-y-[2px]` 
                            : `bg-white border-[#E2E8F0] ${style.hoverBorder} hover:shadow-[0_8px_20px_rgba(0,0,0,0.04)] md:hover:-translate-y-[2px]`
                        }`}
                      >
                        {/* selection background overlay */}
                        {branch === b && <div className={`absolute inset-0 opacity-50 ${style.bg} pointer-events-none`}></div>}
                        
                        <div className="flex items-center gap-3 lg:gap-4 relative z-10 flex-1 min-w-0 pr-2">
                          <div className={`w-12 h-12 lg:w-14 lg:h-14 rounded-full flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110 ${style.iconBg} ${style.iconText}`}>
                            <style.Icon className="w-6 h-6 lg:w-7 lg:h-7 stroke-[2px]" />
                          </div>
                          
                          <div className="flex flex-col flex-1 min-w-0">
                            <span className={`font-bold tracking-tight leading-snug text-[14px] lg:text-[15px] line-clamp-2 break-words ${branch === b ? style.text : 'text-slate-800'}`}>
                              {pb.name}
                            </span>
                            {pb.short && (
                              <span className={`text-[12px] font-semibold mt-0.5 truncate ${branch === b ? style.iconText : 'text-slate-500'}`}>
                                {pb.short}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 relative z-10 transition-all duration-300 ${
                          branch === b 
                            ? `border-transparent ${style.iconBg} ${style.iconText}` 
                            : `border-slate-200 bg-white text-slate-400 group-hover:border-transparent group-hover:${style.iconBg} group-hover:${style.iconText}`
                        }`}>
                          <ArrowRight className="w-4 h-4 stroke-[2.5px]" />
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
              
              {educationCategory === 'Polytechnic' && (
                <div className="mt-4 shrink-0">
                  <label className="block text-[15px] font-medium text-[#6B7280] dark:text-slate-400 mb-2">Select Semester</label>
                  <select
                    value={semester}
                    onChange={e => setSemester(e.target.value)}
                    className="w-full h-[56px] border border-[#E5E7EB] bg-white text-slate-800 rounded-[16px] px-4 text-[16px] outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all font-medium hover:border-slate-300 shadow-sm appearance-none cursor-pointer"
                  >
                    <option value="" disabled>Select Semester</option>
                    {POLYTECHNIC_SEMESTERS.map((s, i) => <option key={i+1} value={`Sem ${i+1}`}>{s}</option>)}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: COMPETITIVE EXAMS */}
          {step === 4 && (
            <div className="animate-in fade-in slide-in-from-right-8 duration-250 flex-1 flex flex-col">
              <h3 className="text-[24px] lg:text-[28px] font-bold text-slate-800 mb-2 lg:mb-3 tracking-tight text-center sm:text-left">
                Interested in Competitive Exams?
              </h3>
              <p className="text-[14px] lg:text-[16px] font-normal text-slate-500 mb-6 lg:mb-8 flex flex-wrap items-center justify-center sm:justify-start gap-2 text-center sm:text-left">
                <span className="px-2 py-1 lg:px-2.5 bg-slate-100 text-slate-600 rounded-[6px] lg:rounded-lg text-[11px] lg:text-[12px] font-bold uppercase tracking-wider">Optional</span>
                Select any exams you are preparing for to get tailored study materials.
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:gap-5 mt-auto sm:mt-0 mb-auto sm:mb-0">
                {competitiveExamsList.map((exam) => {
                  const isSelected = examInterests.includes(exam);
                  return (
                    <button
                      key={exam}
                      onClick={() => toggleExam(exam)}
                      className={`flex items-center p-4 lg:p-5 h-[70px] lg:h-[90px] rounded-[16px] border-[1.5px] transition-all duration-200 relative overflow-hidden ${
                        isSelected ? 'border-transparent bg-blue-50/50 shadow-[0_8px_30px_rgba(37,99,235,0.2)] sm:-translate-y-1' : 'border-[#E2E8F0] bg-white hover:border-[#2563EB]/40 hover:bg-slate-50 sm:hover:-translate-y-1 hover:shadow-[0_8px_20px_rgba(15,23,42,0.06)]'
                      }`}
                    >
                      {isSelected && <div className="absolute inset-0 rounded-[16px] p-[1.5px] bg-gradient-to-br from-[#2563EB] to-[#22D3EE] pointer-events-none" style={{ mask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)", maskComposite: "exclude" }}></div>}
                      
                      <div className={`h-6 w-6 lg:h-7 lg:w-7 rounded-[6px] lg:rounded-[8px] border-[2px] flex items-center justify-center mr-4 lg:mr-5 transition-all duration-200 shrink-0 ${
                        isSelected ? 'bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] border-transparent shadow-md' : 'border-slate-300 bg-white'
                      }`}>
                        {isSelected && <svg className="h-3.5 w-3.5 lg:h-4 lg:w-4 text-white animate-in zoom-in duration-200 drop-shadow-sm" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
                      </div>
                      <span className={`font-bold text-[15px] lg:text-[16px] tracking-wide ${isSelected ? 'text-slate-900' : 'text-slate-700'}`}>{exam}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="mt-8 lg:mt-auto pt-6 lg:pt-10 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-0 shrink-0">
            {step > 1 ? (
              <button
                onClick={() => setStep(s => s - 1)}
                className="group flex items-center justify-center px-6 py-3.5 rounded-[16px] text-[15px] lg:text-[16px] font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-all duration-200 border border-transparent hover:border-slate-200 w-full sm:w-auto"
              >
                <ChevronRight className="mr-2 h-5 w-5 rotate-180 transition-transform group-hover:-translate-x-1" />
                Back
              </button>
            ) : <div className="hidden sm:block"></div>}

            <button
              onClick={nextStep}
              disabled={loading || (step === 1 && !role) || (step === 2 && !selectedCollege) || (step === 3 && (!branch || (educationCategory === 'Polytechnic' && !semester)))}
              className="flex justify-center items-center px-8 lg:px-10 h-[50px] lg:h-[54px] rounded-[16px] bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white text-[15px] lg:text-[16px] font-bold tracking-wide disabled:opacity-50 disabled:from-slate-300 disabled:to-slate-300 disabled:cursor-not-allowed transition-all duration-200 shadow-[0_8px_24px_rgba(37,99,235,0.25)] hover:shadow-[0_12px_32px_rgba(37,99,235,0.35)] disabled:shadow-none sm:hover:-translate-y-1 disabled:translate-y-0 w-full sm:w-auto"
            >
              {loading ? 'Saving...' : step === 3 || step === 4 ? 'Finish Setup' : 'Continue'}
              {!loading && step < 3 && <ChevronRight className="ml-2 h-5 w-5" />}
            </button>
          </div>

        </div>
      </div>
      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar {
          width: 8px;
          opacity: 0;
          transition: opacity 0.3s;
        }
        .custom-scrollbar:hover::-webkit-scrollbar {
          opacity: 1;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background-color: transparent;
          border-radius: 20px;
        }
        .custom-scrollbar:hover::-webkit-scrollbar-thumb {
          background-color: #cbd5e1;
        }
      `}} />
    </div>
  );
}
