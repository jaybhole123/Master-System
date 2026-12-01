import { STORAGE_KEYS, TITLES } from './constants';
import supabase from '../../../SupabaseClient';

const toFullRep = (rep) => TITLES[rep] || rep;
const toRepKey = (rep) => Object.keys(TITLES).find(k => TITLES[k] === rep) || rep;

export let ofMeta = {};
try {
  ofMeta = JSON.parse(localStorage.getItem(STORAGE_KEYS.PDF_META) || '{}') || {};
} catch (e) {
  ofMeta = {};
}

export const ofSaveMeta = () => {
  try {
    localStorage.setItem(STORAGE_KEYS.PDF_META, JSON.stringify(ofMeta));
  } catch (e) {}
};

export async function ofFetchAllFromDB() {
  if (!supabase) return ofMeta;
  try {
    const { data, error } = await supabase.from('plant_report_pdfs').select('*');
    if (error) {
      console.error('Error fetching plant_report_pdfs:', error);
      return ofMeta;
    }
    if (Array.isArray(data)) {
      const next = {};
      data.forEach(item => {
        const k = ofKey(toRepKey(item.rep), item.date);
        next[k] = {
          name: item.name,
          size: item.size || 0,
          storage_path: item.storage_path,
          public_url: item.public_url,
          at: item.created_at ? new Date(item.created_at).getTime() : Date.now()
        };
      });
      ofMeta = next;
      ofSaveMeta();
    }
  } catch (err) {
    console.error('Exception fetching plant_report_pdfs:', err);
  }
  return ofMeta;
}

export const ofIdb = () =>
  new Promise((res, rej) => {
    const q = indexedDB.open(STORAGE_KEYS.IDB_NAME, 1);
    q.onupgradeneeded = () => q.result.createObjectStore(STORAGE_KEYS.IDB_STORE);
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });

export const ofTx = (mode, fn) =>
  ofIdb().then(
    d =>
      new Promise((res, rej) => {
        const t = d.transaction(STORAGE_KEYS.IDB_STORE, mode),
          r = fn(t.objectStore(STORAGE_KEYS.IDB_STORE));
        t.oncomplete = () => res(r && r.result);
        t.onerror = () => rej(t.error);
      })
  );

export const ofKey = (rep, date) => rep + '|' + date;

export async function ofPut(rep, date, file) {
  const k = ofKey(rep, date);
  let storagePath = '';
  let publicUrl = '';

  if (supabase) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    storagePath = `${rep}/${date}/${Date.now()}_${safeName}`;

    const { error: upErr } = await supabase.storage
      .from('plant-pdfs')
      .upload(storagePath, file, { upsert: true, contentType: file.type || 'application/pdf' });

    if (upErr) {
      console.error('Supabase storage upload error:', upErr);
      throw new Error('Could not upload PDF to Supabase: ' + upErr.message);
    }

    const { data: urlData } = supabase.storage.from('plant-pdfs').getPublicUrl(storagePath);
    publicUrl = urlData?.publicUrl || '';

    const { error: dbErr } = await supabase
      .from('plant_report_pdfs')
      .upsert(
        [{ rep: toFullRep(rep), date, name: file.name, size: file.size || 0, storage_path: storagePath, public_url: publicUrl }],
        { onConflict: 'rep,date' }
      );

    if (dbErr) {
      console.error('Supabase plant_report_pdfs upsert error:', dbErr);
    }
  }

  ofMeta[k] = {
    name: file.name,
    size: file.size,
    storage_path: storagePath,
    public_url: publicUrl,
    at: Date.now()
  };
  ofSaveMeta();

  try {
    await ofTx('readwrite', s => s.put(file, k));
  } catch (e) {
    // Local cache is optional when Supabase succeeded
  }
}

export async function ofGet(k) {
  const meta = ofMeta[k];
  if (meta?.public_url) {
    try {
      const res = await fetch(meta.public_url);
      if (res.ok) return await res.blob();
    } catch (e) {
      console.warn('Fallback to local IndexedDB for PDF:', e);
    }
  }
  return ofTx('readonly', s => s.get(k));
}

export async function ofDel(k) {
  const meta = ofMeta[k];
  const [rep, date] = k.split('|');

  if (supabase && rep && date) {
    try {
      if (meta?.storage_path) {
        await supabase.storage.from('plant-pdfs').remove([meta.storage_path]);
      }
      await supabase.from('plant_report_pdfs').delete().in('rep', [rep, toFullRep(rep)]).eq('date', date);
    } catch (e) {
      console.error('Supabase PDF delete error:', e);
    }
  }

  delete ofMeta[k];
  ofSaveMeta();
  try {
    await ofTx('readwrite', s => s.delete(k));
  } catch (e) {}
}
