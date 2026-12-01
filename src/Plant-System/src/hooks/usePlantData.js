import { useState, useEffect, useCallback } from 'react';
import { STORAGE_KEYS, REPORTS, TITLES } from '../utils/constants';
import supabase from '../../../SupabaseClient';

const toFullRep = (rep) => TITLES[rep] || rep;
const toRepKey = (rep) => Object.keys(TITLES).find(k => TITLES[k] === rep) || rep;

const toDbRow = (r) => {
  const vals = Array.isArray(r.vals) ? r.vals : [];
  return {
    id: String(r.id),
    rep: toFullRep(r.rep),
    date: r.date,
    sec: r.sec,
    label: r.label,
    val_1: vals[0] !== undefined && vals[0] !== null ? String(vals[0]) : '',
    val_2: vals[1] !== undefined && vals[1] !== null ? String(vals[1]) : '',
    val_3: vals[2] !== undefined && vals[2] !== null ? String(vals[2]) : '',
    val_4: vals[3] !== undefined && vals[3] !== null ? String(vals[3]) : '',
    val_5: vals[4] !== undefined && vals[4] !== null ? String(vals[4]) : '',
    val_6: vals[5] !== undefined && vals[5] !== null ? String(vals[5]) : '',
    val_7: vals[6] !== undefined && vals[6] !== null ? String(vals[6]) : '',
    val_8: vals[7] !== undefined && vals[7] !== null ? String(vals[7]) : '',
    val_9: vals[8] !== undefined && vals[8] !== null ? String(vals[8]) : '',
    val_10: vals[9] !== undefined && vals[9] !== null ? String(vals[9]) : '',
    draft: !!r.draft
  };
};

const fromDbRow = (r) => {
  const repKey = toRepKey(r.rep);
  const colCount = REPORTS[repKey]?.secs?.[r.sec]?.cols?.length || 1;
  const allVals = [r.val_1, r.val_2, r.val_3, r.val_4, r.val_5, r.val_6, r.val_7, r.val_8, r.val_9, r.val_10];
  return {
    id: r.id,
    rep: repKey,
    date: r.date,
    sec: r.sec,
    label: r.label,
    vals: allVals.slice(0, colCount).map(v => (v === null || v === undefined ? '' : v)),
    ...(r.draft ? { draft: true } : {})
  };
};

export function usePlantData(showToast) {
  const [rows, setRows] = useState(() => {
    try {
      const r = JSON.parse(localStorage.getItem(STORAGE_KEYS.DATA) || 'null');
      if (r && Array.isArray(r.rows)) return r.rows;
    } catch (e) {}
    return [];
  });

  const persist = useCallback(newRows => {
    try {
      localStorage.setItem(STORAGE_KEYS.DATA, JSON.stringify({ rows: newRows }));
    } catch (e) {
      if (showToast) showToast('Browser storage is blocked. Data will be lost on refresh.', true);
    }
  }, [showToast]);

  // Fetch saved plant report rows from Supabase on mount
  const fetchRowsFromDB = useCallback(async () => {
    if (!supabase) return;
    try {
      const { data, error } = await supabase
        .from('plant_report_rows')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) {
        console.error('Error fetching plant_report_rows:', error);
        return;
      }

      if (Array.isArray(data)) {
        const mapped = data.map(fromDbRow);
        setRows(prev => {
          const localDrafts = prev.filter(r => r.draft);
          const merged = [...mapped, ...localDrafts];
          persist(merged);
          return merged;
        });
      }
    } catch (err) {
      console.error('Exception fetching plant_report_rows:', err);
    }
  }, [persist]);

  useEffect(() => {
    fetchRowsFromDB();
  }, [fetchRowsFromDB]);

  const updateRows = useCallback(updater => {
    setRows(prev => {
      const updated = typeof updater === 'function' ? updater(prev) : updater;
      persist(updated);
      return updated;
    });
  }, [persist]);

  const live = useCallback(() => {
    const dk = new Set(rows.filter(r => r.draft).map(r => r.rep + '|' + r.date));
    return rows.filter(r => r.draft || !dk.has(r.rep + '|' + r.date));
  }, [rows]);

  const drafts = useCallback(rep => {
    return rows.filter(r => r.draft && r.rep === rep);
  }, [rows]);

  const rowsOf = useCallback((rep, date, sec) => {
    return live().filter(r => r.rep === rep && r.date === date && (!sec || r.sec === sec));
  }, [live]);

  const hasRows = useCallback((rep, date) => {
    return live().some(r => r.rep === rep && r.date === date);
  }, [live]);

  const deleteRow = useCallback(async id => {
    const r = rows.find(x => x.id === id);
    if (!r) return;
    if (!window.confirm('Delete the row "' + r.label + '"?')) return;
    updateRows(prev => prev.filter(x => x.id !== id));
    if (supabase && !r.draft) {
      await supabase.from('plant_report_rows').delete().eq('id', String(id));
    }
    if (showToast) showToast('Row deleted');
  }, [rows, updateRows, showToast]);

  const saveReport = useCallback(async rep => {
    const d = drafts(rep);
    updateRows(prev => {
      let next = [...prev];
      if (d.length) {
        const keys = new Set(d.map(r => r.date));
        next = next.filter(r => r.draft || r.rep !== rep || !keys.has(r.date));
        next = next.map(r => {
          if (r.draft && r.rep === rep) {
            const copy = { ...r };
            delete copy.draft;
            return copy;
          }
          return r;
        });
      }
      return next;
    });

    if (supabase && d.length) {
      try {
        const dates = [...new Set(d.map(r => r.date))];
        for (const dt of dates) {
          await supabase.from('plant_report_rows').delete().in('rep', [rep, toFullRep(rep)]).eq('date', dt);
        }
        const payload = d.map(r => toDbRow({ ...r, draft: false }));
        const { error } = await supabase.from('plant_report_rows').upsert(payload);
        if (error) console.error('Supabase saveReport error:', error);
      } catch (err) {
        console.error('Supabase saveReport exception:', err);
      }
    }
  }, [drafts, updateRows]);

  const discardDrafts = useCallback((rep, onDiscardPdfs) => {
    const d = drafts(rep);
    if (window.confirm('Discard the ' + d.length + ' extracted rows? They have not been saved.')) {
      const ds = [...new Set(d.map(r => r.date))];
      updateRows(prev => {
        const next = prev.filter(r => !(r.draft && r.rep === rep));
        if (onDiscardPdfs) {
          ds.forEach(date => {
            if (!next.some(r => r.rep === rep && r.date === date)) {
              onDiscardPdfs(rep, date);
            }
          });
        }
        return next;
      });
      if (showToast) showToast('Discarded');
    }
  }, [drafts, updateRows, showToast]);

  const deleteDayData = useCallback(async (rep, date, onDeletePdf) => {
    updateRows(prev => prev.filter(r => !(r.rep === rep && r.date === date)));
    if (supabase) {
      await supabase.from('plant_report_rows').delete().in('rep', [rep, toFullRep(rep)]).eq('date', date);
    }
    if (onDeletePdf) onDeletePdf(rep, date);
    if (showToast) showToast('Deleted');
  }, [updateRows, showToast]);

  const syncRowsToDB = useCallback(async (rep, date, rowsToSave) => {
    if (!supabase) return;
    try {
      await supabase.from('plant_report_rows').delete().in('rep', [rep, toFullRep(rep)]).eq('date', date);
      if (rowsToSave.length) {
        const payload = rowsToSave.map(r => toDbRow({ ...r, draft: false }));
        const { error } = await supabase.from('plant_report_rows').upsert(payload);
        if (error) console.error('Supabase syncRowsToDB error:', error);
      }
    } catch (err) {
      console.error('Supabase syncRowsToDB exception:', err);
    }
  }, []);

  const updateSingleRowInDB = useCallback(async (row) => {
    if (!supabase || row.draft) return;
    try {
      const { error } = await supabase.from('plant_report_rows').upsert([toDbRow(row)]);
      if (error) console.error('Supabase updateSingleRowInDB error:', error);
    } catch (err) {
      console.error('Supabase updateSingleRowInDB exception:', err);
    }
  }, []);

  return {
    rows,
    setRows: updateRows,
    live,
    drafts,
    rowsOf,
    hasRows,
    deleteRow,
    saveReport,
    discardDrafts,
    deleteDayData,
    syncRowsToDB,
    updateSingleRowInDB
  };
}
