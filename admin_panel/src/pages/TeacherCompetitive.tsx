import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, addDoc, serverTimestamp, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { db, isFirebaseDemo, auth } from '../firebase';
import Header from '../components/Header';
import { Target, FileText, CheckCircle2, AlertCircle, Link as LinkIcon, Download, Eye, PlayCircle, Library, Bookmark, Trash2, Edit } from 'lucide-react';

const EXAMS = [
  'UPSC', 'MPSC', 'SSC', 'Banking', 'Railway', 'Defence',
  'Police Bharti', 'Talathi', 'Forest', 'ZP Bharti', 'Teaching Exams',
  'CET', 'JEE', 'NEET', 'GATE', 'CAT', 'CLAT', 'CA / CS / CMA',
  'NDA', 'CDS', 'AFCAT', 'Agniveer', 'RRB ALP', 'RRB NTPC',
  'Group C', 'Group D', 'Gram Sevak', 'Panchayat Raj', 'Excise',
  'Customs', 'Income Tax', 'LIC', 'ESIC', 'EPFO', 'IBPS', 'SBI', 'RBI',
  'Maharashtra Government Exams', 'Central Government Exams', 'State PSC', 'Other'
];

const MATERIAL_TYPES = [
  'Notes', 'Books', 'PDFs', 'Previous Papers', 'Question Banks', 
  'Practice Sets', 'Video Lectures', 'Syllabus', 'MCQs', 
  'Mock Tests', 'Current Affairs', 'Handwritten Notes', 'Important Questions'
];

export default function TeacherCompetitive() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [resources, setResources] = useState<any[]>([]);
  const [userProfile, setUserProfile] = useState<any>(null);

  // Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [exam, setExam] = useState(EXAMS[0]);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('General');
  const [materialType, setMaterialType] = useState(MATERIAL_TYPES[0]);
  const [fileUrl, setFileUrl] = useState('');

  // Edit State
  const [editingId, setEditingId] = useState<string | null>(null);

  // Filters State
  const [filterExam, setFilterExam] = useState('All');
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterSubject, setFilterSubject] = useState('');
  const [filterMaterialType, setFilterMaterialType] = useState('All');

  useEffect(() => {
    if (isFirebaseDemo) {
      const stored = localStorage.getItem('demo_user_profile');
      if (stored) setUserProfile(JSON.parse(stored));
    } else {
      const u = auth?.currentUser;
      if (u) {
        const uSub = onSnapshot(query(collection(db, 'users'), where('userId', '==', u.uid)), (snap) => {
          if (!snap.empty) setUserProfile(snap.docs[0].data());
        });
        return () => uSub();
      }
    }
  }, []);

  useEffect(() => {
    if (isFirebaseDemo) {
      const storedRes = localStorage.getItem('demo_resources');
      if (storedRes) {
        setResources(JSON.parse(storedRes).filter((r: any) => r.isCompetitive === true));
      }
    } else {
      const q = query(
        collection(db, 'resources'),
        where('isCompetitive', '==', true)
      );
      const unsubscribe = onSnapshot(q, (snap) => {
        const list: any[] = [];
        snap.forEach(d => list.push({ id: d.id, ...d.data() }));
        list.sort((a, b) => {
          const tA = a.createdAt?.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt || 0).getTime();
          const tB = b.createdAt?.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt || 0).getTime();
          return tB - tA;
        });
        setResources(list);
      }, (err) => {
        console.error('Failed to load competitive materials', err);
      });
      return () => unsubscribe();
    }
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !fileUrl.trim() || !subject.trim()) {
      setError('Title, URL and Subject are required');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        isCompetitive: true,
        examCategory: exam,
        subject: subject.trim(),
        category: category.trim(),
        type: materialType,
        url: fileUrl.trim(),
        uploadedBy: userProfile.userId || auth?.currentUser?.uid,
        uploadedByName: userProfile.name,
        targetCollegeDte: 'ALL',
        targetBranch: 'ALL',
        semester: 'ALL'
      };

      if (editingId) {
        if (isFirebaseDemo) {
          const updated = resources.map(r => r.id === editingId ? { ...r, ...payload } : r);
          setResources(updated);
          localStorage.setItem('demo_resources', JSON.stringify(updated));
        } else {
          await updateDoc(doc(db, 'resources', editingId), payload);
        }
        setSuccess('Material updated successfully!');
        setEditingId(null);
      } else {
        const newResource = {
          ...payload,
          createdAt: isFirebaseDemo ? new Date().toISOString() : serverTimestamp(),
          viewCount: 0,
          downloadCount: 0
        };

        if (isFirebaseDemo) {
          const newList = [{ id: Date.now().toString(), ...newResource }, ...resources];
          setResources(newList);
          localStorage.setItem('demo_resources', JSON.stringify(newList));
        } else {
          await addDoc(collection(db, 'resources'), newResource);
        }
        setSuccess('Material uploaded successfully!');
      }

      // Reset form
      setTitle('');
      setDescription('');
      setSubject('');
      setCategory('General');
      setFileUrl('');
      setExam(EXAMS[0]);
      setMaterialType(MATERIAL_TYPES[0]);

    } catch (err: any) {
      setError(err.message || 'Operation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (resource: any) => {
    setEditingId(resource.id);
    setTitle(resource.title || '');
    setDescription(resource.description || '');
    setExam(resource.examCategory || EXAMS[0]);
    setSubject(resource.subject || '');
    setCategory(resource.category || 'General');
    setMaterialType(resource.type || MATERIAL_TYPES[0]);
    setFileUrl(resource.url || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this competitive material?')) return;
    try {
      if (isFirebaseDemo) {
        const filtered = resources.filter(r => r.id !== id);
        setResources(filtered);
        localStorage.setItem('demo_resources', JSON.stringify(filtered));
      } else {
        await deleteDoc(doc(db, 'resources', id));
      }
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  const handleAction = (e: React.MouseEvent | null, url: string) => {
    if (e) e.stopPropagation();
    if (!url || !url.trim()) return;
    window.open(url, '_blank');
  };

  const filteredResources = resources.filter(r => {
    if (filterExam !== 'All' && r.examCategory !== filterExam) return false;
    if (filterCategory !== 'All' && r.category !== filterCategory) return false;
    if (filterMaterialType !== 'All' && r.type !== filterMaterialType) return false;
    if (filterSubject && !r.subject?.toLowerCase().includes(filterSubject.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="flex-1 bg-[#F8FAFC] min-h-screen font-sans">
      <Header title="Competitive Exams Library" />

      <main className="p-6 md:p-8 max-w-7xl mx-auto space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
        {/* Upload Form */}
        <div className="bg-white rounded-[24px] border border-slate-100 shadow-[0_4px_24px_rgba(0,0,0,0.04)] overflow-hidden">
          <div className="bg-gradient-to-r from-orange-500 to-amber-500 px-8 py-6 text-white relative overflow-hidden">
            <div className="absolute right-0 top-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>
            <h2 className="text-2xl font-extrabold flex items-center gap-3 relative z-10">
              <Target className="h-7 w-7" /> {editingId ? 'Edit Material' : 'Upload Competitive Material'}
            </h2>
          </div>

          <form onSubmit={handleUpload} className="p-8 space-y-6">
            {error && <div className="p-4 bg-red-50 text-red-700 rounded-xl font-bold flex gap-2"><AlertCircle className="w-5 h-5"/>{error}</div>}
            {success && <div className="p-4 bg-emerald-50 text-emerald-700 rounded-xl font-bold flex gap-2"><CheckCircle2 className="w-5 h-5"/>{success}</div>}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-extrabold text-slate-700">Resource Title</label>
                <input required type="text" value={title} onChange={e => setTitle(e.target.value)} className="w-full border border-slate-200 rounded-xl px-5 py-3 outline-none focus:ring-2 focus:ring-amber-500 hover:border-amber-300 transition-all font-medium" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-extrabold text-slate-700">URL / Link</label>
                <div className="relative">
                  <LinkIcon className="absolute left-4 top-3.5 h-5 w-5 text-slate-400" />
                  <input required type="url" value={fileUrl} onChange={e => setFileUrl(e.target.value)} className="w-full border border-slate-200 rounded-xl pl-12 pr-5 py-3 outline-none focus:ring-2 focus:ring-amber-500 hover:border-amber-300 transition-all font-medium" />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-extrabold text-slate-700">Exam</label>
                <select value={exam} onChange={e => setExam(e.target.value)} className="w-full border border-slate-200 rounded-xl px-5 py-3 outline-none focus:ring-2 focus:ring-amber-500 hover:border-amber-300 bg-white transition-all font-medium">
                  {EXAMS.map(ex => <option key={ex} value={ex}>{ex}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-extrabold text-slate-700">Material Type</label>
                <select value={materialType} onChange={e => setMaterialType(e.target.value)} className="w-full border border-slate-200 rounded-xl px-5 py-3 outline-none focus:ring-2 focus:ring-amber-500 hover:border-amber-300 bg-white transition-all font-medium">
                  {MATERIAL_TYPES.map(mt => <option key={mt} value={mt}>{mt}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-extrabold text-slate-700">Subject</label>
                <input required type="text" value={subject} onChange={e => setSubject(e.target.value)} placeholder="e.g. History" className="w-full border border-slate-200 rounded-xl px-5 py-3 outline-none focus:ring-2 focus:ring-amber-500 hover:border-amber-300 transition-all font-medium" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-extrabold text-slate-700">Category</label>
                <input required type="text" value={category} onChange={e => setCategory(e.target.value)} placeholder="e.g. General Studies" className="w-full border border-slate-200 rounded-xl px-5 py-3 outline-none focus:ring-2 focus:ring-amber-500 hover:border-amber-300 transition-all font-medium" />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="text-sm font-extrabold text-slate-700">Description</label>
                <textarea value={description} onChange={e => setDescription(e.target.value)} rows={3} className="w-full border border-slate-200 rounded-xl px-5 py-3 outline-none focus:ring-2 focus:ring-amber-500 hover:border-amber-300 transition-all font-medium"></textarea>
              </div>
            </div>

            <div className="flex gap-4">
              <button type="submit" disabled={loading} className="px-8 py-3.5 bg-gradient-to-r from-orange-500 to-amber-500 text-white font-bold rounded-xl hover:shadow-lg hover:-translate-y-1 transition-all disabled:opacity-50">
                {loading ? 'Processing...' : editingId ? 'Update Material' : 'Upload Material'}
              </button>
              {editingId && (
                <button type="button" onClick={() => setEditingId(null)} className="px-8 py-3.5 bg-slate-100 text-slate-700 font-bold rounded-xl hover:bg-slate-200 transition-all">
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Filters & List */}
        <div>
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
            <h3 className="text-2xl font-extrabold text-slate-800 tracking-tight">Competitive Library</h3>
            <div className="flex gap-3 flex-wrap">
              <select value={filterExam} onChange={e => setFilterExam(e.target.value)} className="border border-slate-200 rounded-xl px-4 py-2 text-[15px] font-bold bg-white text-slate-700 outline-none hover:border-amber-300">
                <option value="All">All Exams</option>
                {EXAMS.map(ex => <option key={ex} value={ex}>{ex}</option>)}
              </select>
              <select value={filterMaterialType} onChange={e => setFilterMaterialType(e.target.value)} className="border border-slate-200 rounded-xl px-4 py-2 text-[15px] font-bold bg-white text-slate-700 outline-none hover:border-amber-300">
                <option value="All">All Types</option>
                {MATERIAL_TYPES.map(mt => <option key={mt} value={mt}>{mt}</option>)}
              </select>
              <input type="text" placeholder="Filter by subject..." value={filterSubject} onChange={e => setFilterSubject(e.target.value)} className="border border-slate-200 rounded-xl px-4 py-2 text-[15px] font-bold bg-white text-slate-700 outline-none hover:border-amber-300 w-48" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredResources.map(resource => (
              <div key={resource.id} onClick={() => handleAction(null, resource.url)} className="bg-white rounded-[24px] border border-slate-100 p-6 flex flex-col hover:shadow-xl hover:border-amber-200 hover:-translate-y-1 transition-all cursor-pointer group">
                <div className="flex justify-between items-start mb-4">
                  <span className="px-3 py-1 bg-amber-50 text-amber-600 rounded-lg text-[13px] font-extrabold uppercase tracking-wider">{resource.examCategory}</span>
                  {(userProfile?.userId === resource.uploadedBy || auth?.currentUser?.uid === resource.uploadedBy) && (
                    <div className="flex gap-2">
                      <button onClick={(e) => { e.stopPropagation(); handleEdit(resource); }} className="p-2 text-slate-400 hover:text-blue-500 bg-slate-50 hover:bg-blue-50 rounded-xl transition-colors"><Edit className="w-4 h-4"/></button>
                      <button onClick={(e) => { e.stopPropagation(); handleDelete(resource.id); }} className="p-2 text-slate-400 hover:text-red-500 bg-slate-50 hover:bg-red-50 rounded-xl transition-colors"><Trash2 className="w-4 h-4"/></button>
                    </div>
                  )}
                </div>
                
                <h4 className="text-xl font-extrabold text-slate-800 mb-3 line-clamp-2 tracking-tight group-hover:text-orange-500 transition-colors">{resource.title}</h4>
                <div className="text-[15px] font-bold text-slate-600 mb-4 flex items-center gap-2"><Library className="w-4 h-4"/> {resource.subject} • {resource.type}</div>
                
                <div className="mt-auto flex justify-between items-center pt-4 border-t border-slate-50">
                  <div className="text-[13px] font-bold text-slate-400">By {resource.uploadedByName || 'Unknown'}</div>
                  <div className="flex gap-2 relative z-10">
                    <button onClick={(e) => handleAction(e, resource.url)} className="p-2.5 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-xl transition-colors"><Eye className="w-[18px] h-[18px]"/></button>
                    <button onClick={(e) => handleAction(e, resource.url)} className="p-2.5 bg-slate-50 text-slate-600 hover:bg-slate-200 rounded-xl transition-colors"><Download className="w-[18px] h-[18px]"/></button>
                  </div>
                </div>
              </div>
            ))}
            {filteredResources.length === 0 && (
              <div className="col-span-full py-16 text-center text-slate-500 font-bold bg-white rounded-3xl border border-slate-100">
                <Target className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                <h3 className="text-xl text-slate-700">No competitive materials found.</h3>
                <p className="text-sm mt-2">Try adjusting your filters or upload a new material.</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
