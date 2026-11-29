export const DEFAULT_BRANCHES = [
  'Computer Engineering', 'Information Technology', 'AI & DS', 'AI & ML',
  'Mechanical Engineering', 'Civil Engineering', 'Electrical Engineering',
  'Electronics & Telecommunication', 'Chemical Engineering', 'Pharmacy', 
  'Computer Science and Engineering', 'Electronics and Computer Engineering', 'Data Science', 'Other',
  'Instrumentation', 'Automobile Engineering', 'MBA', 'MCA',
  'Diploma Branches', 'BSc', 'BCom', 'BA', 'MTech', 'Polytechnic Programs', 'Other Courses'
];

import { COLLEGE_BRANCHES } from '../data/collegeBranches';
import { PHARMACY_BRANCHES } from '../data/pharmacyBranches';
import { polytechnicBranches } from '../data/polytechnicBranches';
import { bcaBranches } from '../data/bcaBranches';

export const getCollegeBranches = (dteCode?: string | null): string[] => {
  if (!dteCode) return [];
  
  if (COLLEGE_BRANCHES[dteCode] && COLLEGE_BRANCHES[dteCode].length > 0) {
    return COLLEGE_BRANCHES[dteCode];
  }

  // DO NOT fallback to DEFAULT_BRANCHES per strict instructions
  return [];
};

export const getPharmacyBranches = (dteCode?: string | null): {name: string, choiceCode: string}[] => {
  if (!dteCode) return [];
  if (PHARMACY_BRANCHES[dteCode] && PHARMACY_BRANCHES[dteCode].length > 0) {
    return PHARMACY_BRANCHES[dteCode];
  }
  return [];
};

export const getPolytechnicBranches = (dteCode?: string | null): {branchName: string, choiceCode: string}[] => {
  if (!dteCode) return [];
  if (polytechnicBranches[dteCode] && polytechnicBranches[dteCode].length > 0) {
    return polytechnicBranches[dteCode];
  }
  return [];
};

export const getBCABranches = (dteCode?: string | null): {name: string, choiceCode: string}[] => {
  if (!dteCode) return [];
  if (bcaBranches[dteCode] && bcaBranches[dteCode].length > 0) {
    return bcaBranches[dteCode];
  }
  return [];
};

export const getBranchDisplayInfo = (b: string) => {
  if (b === 'Computer Science and Engineering') return { name: b, short: '', rank: 1 };
  if (b === 'Information Technology') return { name: b, short: '', rank: 2 };
  if (b === 'Electronics and Computer Engineering') return { name: b, short: '', rank: 5 };
  if (b === 'Data Science') return { name: b, short: '', rank: 3 };

  const normalized = b.toLowerCase().replace(/and/g, '&').replace(/\s+/g, ' ').trim();
  
  if (normalized.includes('computer science & engineering') || normalized === 'cse') return { name: 'Computer Science & Engineering', short: 'CSE', rank: 1 };
  if (normalized.includes('information technology') || normalized === 'it') return { name: 'Information Technology', short: 'IT', rank: 2 };
  if (normalized === 'data science') return { name: 'Data Science', short: '', rank: 3 };
  if (normalized.includes('ai & ml') || normalized.includes('artificial intelligence & machine learning')) return { name: 'Artificial Intelligence & Machine Learning', short: 'AI & ML', rank: 4 };
  if (normalized.includes('electronics & computer engineering') || normalized === 'ece') return { name: 'Electronics & Computer Engineering', short: 'ECE', rank: 5 };
  if (normalized.includes('ai & ds') || normalized.includes('artificial intelligence & data science')) return { name: 'Artificial Intelligence & Data Science', short: 'AI & DS', rank: 6 };
  if (normalized.includes('electronics & telecommunication') || normalized === 'entc' || normalized === 'extc') return { name: 'Electronics & Telecommunication Engineering', short: 'ENTC', rank: 7 };
  if (normalized === 'electrical engineering') return { name: 'Electrical Engineering', short: '', rank: 8 };
  if (normalized === 'mechanical engineering') return { name: 'Mechanical Engineering', short: '', rank: 9 };
  if (normalized === 'civil engineering') return { name: 'Civil Engineering', short: '', rank: 10 };
  if (normalized === 'chemical engineering') return { name: 'Chemical Engineering', short: '', rank: 11 };
  if (normalized === 'pharmacy') return { name: 'Pharmacy', short: '', rank: 12 };
  if (normalized === 'computer engineering') return { name: 'Computer Engineering', short: '', rank: 13 };
  if (normalized === 'biotechnology') return { name: 'Biotechnology', short: '', rank: 14 };
  if (normalized === 'agriculture engineering') return { name: 'Agriculture Engineering', short: '', rank: 15 };
  if (normalized === 'textile engineering') return { name: 'Textile Engineering', short: '', rank: 16 };
  if (normalized === 'production engineering') return { name: 'Production Engineering', short: '', rank: 17 };
  if (normalized.includes('instrumentation')) return { name: 'Instrumentation Engineering', short: '', rank: 18 };
  if (normalized === 'mining engineering') return { name: 'Mining Engineering', short: '', rank: 19 };
  if (normalized === 'bca' || normalized === 'b.c.a.') return { name: 'BCA', short: '', rank: 20 };
  if (normalized === 'other') return { name: 'Other', short: '', rank: 21 };
  
  return { name: b, short: '', rank: 99 };
};

export const processBranches = (branches: string[]) => {
  return branches
    .map(b => {
      const info = getBranchDisplayInfo(b);
      return { ...info, original: b };
    })
    .sort((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank;
      return a.name.localeCompare(b.name);
    });
};
