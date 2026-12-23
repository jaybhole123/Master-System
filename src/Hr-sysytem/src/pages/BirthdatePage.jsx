import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';
import { Cake, Search, Pencil, Check, X, Loader, Calendar } from 'lucide-react';

const formatDisplayDate = (dateVal) => {
  if (!dateVal) return null;
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return String(dateVal);
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return String(dateVal);
  }
};

const getDesignationBadgeClass = (desig) => {
  if (!desig || desig === '-') return 'bg-slate-100 text-slate-500 border-slate-200';
  const palette = [
    'bg-blue-50 text-blue-700 border-blue-200',
    'bg-purple-50 text-purple-700 border-purple-200',
    'bg-teal-50 text-teal-700 border-teal-200',
    'bg-indigo-50 text-indigo-700 border-indigo-200',
    'bg-rose-50 text-rose-700 border-rose-200',
    'bg-cyan-50 text-cyan-700 border-cyan-200',
  ];
  let hash = 0;
  for (let i = 0; i < desig.length; i++) hash = desig.charCodeAt(i) + ((hash << 5) - hash);
  return palette[Math.abs(hash) % palette.length];
};

export default function BirthdatePage() {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState('ALL'); // ALL | SET | MISSING
  const [editingId, setEditingId] = useState(null);
  const [editDate, setEditDate] = useState('');
  const [savingId, setSavingId] = useState(null);

  const fetchEmployees = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('users')
        .select('id, user_name, department, designation, role, date_of_birth');

      if (error) throw error;
      const sorted = (data || []).sort((a, b) =>
        (a.user_name || a.name || '').localeCompare(b.user_name || b.name || '')
      );
      setEmployees(sorted);
    } catch (err) {
      console.error('Error fetching employees:', err);
      toast.error('Failed to load employee birthdates');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  const getBirthDate = (emp) => emp?.date_of_birth || emp?.dob || '';
  const getDisplayName = (emp) => emp?.user_name || emp?.name || '-';

  const filtered = useMemo(() => {
    const list = employees.filter((emp) => {
      const dob = getBirthDate(emp);
      if (filterMode === 'SET' && !dob) return false;
      if (filterMode === 'MISSING' && dob) return false;
      if (filterMode === 'UPCOMING' && !isUpcomingBirthday(dob)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          getDisplayName(emp).toLowerCase().includes(q) ||
          (emp.department || '').toLowerCase().includes(q) ||
          (emp.designation || '').toLowerCase().includes(q)
        );
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const dobA = getBirthDate(a);
      const dobB = getBirthDate(b);
      if (!dobA && !dobB) return getDisplayName(a).localeCompare(getDisplayName(b));
      if (!dobA) return 1;
      if (!dobB) return -1;
      const dA = new Date(dobA);
      const dB = new Date(dobB);
      const mDiff = dA.getMonth() - dB.getMonth();
      if (mDiff !== 0) return mDiff;
      return dA.getDate() - dB.getDate();
    });
  }, [employees, search, filterMode]);

  const missingCount = useMemo(() => employees.filter((e) => !getBirthDate(e)).length, [employees]);

  const isUpcomingBirthday = (dobStr) => {
    if (!dobStr) return false;
    const d = new Date(dobStr);
    if (isNaN(d.getTime())) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const nextBday = new Date(today.getFullYear(), d.getMonth(), d.getDate());
    if (nextBday < today) nextBday.setFullYear(today.getFullYear() + 1);
    const diffDays = Math.ceil((nextBday - today) / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 30;
  };

  const upcomingCount = useMemo(
    () => employees.filter((e) => isUpcomingBirthday(getBirthDate(e))).length,
    [employees]
  );

  const startEdit = (emp) => {
    setEditingId(emp.id);
    const existing = getBirthDate(emp);
    setEditDate(existing ? String(existing).slice(0, 10) : '');
  };

  const handleSave = async (emp) => {
    if (!editDate) {
      toast.error('Please select a birth date');
      return;
    }
    setSavingId(emp.id);
    try {
      const updatePayload = { date_of_birth: editDate };
      const { error } = await supabase
        .from('users')
        .update(updatePayload)
        .eq('id', emp.id);

      if (error) throw error;

      setEmployees((prev) =>
        prev.map((item) =>
          item.id === emp.id ? { ...item, ...updatePayload } : item
        )
      );
      toast.success(`Birth date updated for ${getDisplayName(emp)}`);
      setEditingId(null);
      setEditDate('');
    } catch (err) {
      console.error('Error updating birthdate:', err);
      toast.error('Failed to update birth date');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="p-0 space-y-4 w-full">
      {/* Header */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-red-50 text-[#e7000b] flex items-center justify-center border border-red-100">
            <Cake size={22} />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-slate-900">Employee Birthdates</h1>
            <p className="text-xs text-slate-500 font-medium">
              View &amp; update employee birth dates ({employees.length} Total · {missingCount} Missing)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterMode('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
              filterMode === 'ALL'
                ? 'bg-[#e7000b] text-white border-[#e7000b]'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            All ({employees.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('MISSING')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
              filterMode === 'MISSING'
                ? 'bg-amber-600 text-white border-amber-600'
                : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
            }`}
          >
            Missing ({missingCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('UPCOMING')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
              filterMode === 'UPCOMING'
                ? 'bg-purple-600 text-white border-purple-600'
                : 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100'
            }`}
          >
            Coming Soon ({upcomingCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('SET')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
              filterMode === 'SET'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            Set ({employees.length - missingCount})
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div
          onClick={() => setFilterMode('ALL')}
          className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs cursor-pointer hover:border-red-200 transition-colors"
        >
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Total Employees</span>
          <div className="text-2xl font-black text-slate-900 mt-1">{employees.length}</div>
          <span className="text-[11px] font-semibold text-slate-500">All staff records</span>
        </div>

        <div
          onClick={() => setFilterMode('SET')}
          className="bg-white rounded-2xl p-4 border border-emerald-200/80 shadow-xs cursor-pointer hover:border-emerald-300 transition-colors"
        >
          <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider block">Birthdate Set</span>
          <div className="text-2xl font-black text-emerald-600 mt-1">{employees.length - missingCount}</div>
          <span className="text-[11px] font-semibold text-emerald-700/80">Updated in DB</span>
        </div>

        <div
          onClick={() => setFilterMode('MISSING')}
          className="bg-white rounded-2xl p-4 border border-amber-200/80 shadow-xs cursor-pointer hover:border-amber-300 transition-colors"
        >
          <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider block">Missing Birthdate</span>
          <div className="text-2xl font-black text-amber-600 mt-1">{missingCount}</div>
          <span className="text-[11px] font-semibold text-amber-700/80">Needs update</span>
        </div>

        <div
          onClick={() => setFilterMode('UPCOMING')}
          className="bg-gradient-to-br from-purple-50 to-white rounded-2xl p-4 border border-purple-200/80 shadow-xs cursor-pointer hover:border-purple-300 transition-colors"
        >
          <span className="text-[11px] font-bold text-purple-700 uppercase tracking-wider block">Coming Soon (30 Days)</span>
          <div className="text-2xl font-black text-purple-600 mt-1">{upcomingCount}</div>
          <span className="text-[11px] font-semibold text-purple-700/80">Upcoming birthdays</span>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100">
          <div className="relative max-w-md">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee name or department..."
              className="w-full pl-9 pr-3 py-2 text-xs font-semibold border border-slate-200 rounded-lg focus:outline-none focus:border-red-500"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4 w-14 text-center">#</th>
                <th className="py-3 px-4">Employee Name</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Designation</th>
                <th className="py-3 px-4">Birth Date</th>
                <th className="py-3 px-4 text-right w-44">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Loader className="w-6 h-6 animate-spin mx-auto mb-2 text-red-500" />
                    Loading employees...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400 text-xs font-semibold">
                    No employees found
                  </td>
                </tr>
              ) : (
                filtered.map((emp, idx) => {
                  const dob = getBirthDate(emp);
                  const isEditing = editingId === emp.id;

                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 text-center text-xs font-bold text-slate-400">{idx + 1}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">{getDisplayName(emp)}</td>
                      <td className="py-3 px-4 text-xs font-semibold text-slate-500">{emp.department || '-'}</td>
                      <td className="py-3 px-4">
                        {(() => {
                          const desig = emp.designation || emp.role || '-';
                          return (
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${getDesignationBadgeClass(desig)}`}>
                              {desig}
                            </span>
                          );
                        })()}
                      </td>
                      <td className="py-3 px-4">
                        {isEditing ? (
                          <input
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className="px-2.5 py-1.5 text-xs font-bold border border-red-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20"
                          />
                        ) : dob ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                            <Calendar size={12} />
                            {formatDisplayDate(dob)}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold">
                            Not Set
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={savingId === emp.id}
                              onClick={() => handleSave(emp)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              <Check size={13} /> Save
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setEditDate('');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                            >
                              <X size={13} /> Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEdit(emp)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                              !dob
                                ? 'bg-[#e7000b] hover:bg-[#c50009] text-white shadow-2xs'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                            }`}
                          >
                            <Pencil size={12} />
                            {!dob ? 'Set Birthdate' : 'Edit'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
