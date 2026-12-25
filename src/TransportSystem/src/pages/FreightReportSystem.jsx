import React, { useState, useMemo, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  Plus, Upload, Download, Trash2, Eye, Edit2, X, Search, RotateCcw
} from 'lucide-react';

const STORAGE_KEY = 'freightRows';

const COLS = [
  ['date', 'Date', 'date'],
  ['buyer', 'Buyer'],
  ['seller', 'Seller'],
  ['from', 'From'],
  ['item', 'Item'],
  ['vehicle', 'Vehicle'],
  ['qty', 'Qty.', 'number'],
  ['rcvd', 'Rcvd Qty.', 'number'],
  ['rate', 'Rate', 'number'],
  ['freight', 'Freight', 'number'],
  ['adv', 'Freight Advance', 'number'],
  ['short', 'Short Qty.', 'c'],
  ['srate', 'Short Rate', 'number'],
  ['actual', 'Actual Freight', 'c'],
  ['after', 'After Shortage', 'c'],
  ['tds', 'Tds 1%/2%', 'c'],
  ['paid', 'Total Paid', 'c'],
  ['inv', 'Sale Invoice'],
  ['trans', 'Transporter'],
  ['pan', 'Pan No.'],
  ['bdate', 'Bilty Date', 'date'],
  ['binv', 'Bilty Invoice'],
];

const SUM_COLS = new Set(['qty', 'rcvd', 'short', 'actual', 'after', 'tds', 'paid']);
const QTY_COLS = new Set(['qty', 'rcvd', 'short']);

const calcRow = (raw) => {
  const o = { ...raw };
  ['qty', 'rcvd', 'rate', 'freight', 'adv', 'srate', 'tdsp'].forEach((k) => {
    o[k] = Number(o[k]) || 0;
  });
  o.short = Number(Math.max(0, o.qty - o.rcvd).toFixed(3));
  o.actual = Math.round(o.qty * o.freight);
  o.after = Math.round(o.actual - o.short * o.srate);
  o.tds = Math.round((o.after * o.tdsp) / 100);
  o.paid = o.after - o.tds - o.adv;
  return o;
};

const seedRow = (buyer, vehicle, qty, rate, inv, bdate, binv) =>
  calcRow({
    date: '2026-12-21',
    buyer,
    seller: 'JBT',
    from: 'VRAJ IRON',
    item: 'BILLET',
    vehicle,
    qty,
    rcvd: qty,
    rate,
    freight: 400,
    adv: 0,
    srate: 0,
    tdsp: 1,
    inv: `JBT/2026-27/${inv}`,
    trans: 'YASH TRANSPORT',
    pan: 'AMFPT9187L',
    bdate,
    binv,
  });

const DEFAULT_DATA = [
  seedRow('DEVI IRON', 'CG04NX7121', 42.5, 42200, 3440, '2026-12-08', '2518'),
  seedRow('DEVI IRON', 'CG04MB6121', 40.41, 42500, 3583, '2026-12-13', '2530'),
  seedRow('DEVI IRON', 'CG04MC2721', 40.39, 43300, 3603, '2026-12-14', '2531'),
  seedRow('MAURVI ISPAT', 'CG04JD0721', 40.48, 43750, 3589, '2026-12-13', '2533'),
  seedRow('MAURVI ISPAT', 'CG04JC4021', 40.59, 43750, 3585, '2026-12-13', '2534'),
  seedRow('MAURVI ISPAT', 'CG04JD0821', 40.47, 43750, 3586, '2026-12-13', '2532'),
];

const dmy = (d) => (d ? String(d).split('-').reverse().join('-') : '');
const showVal = (o, k) => {
  if (k === 'date' || k === 'bdate') return dmy(o[k]);
  if (QTY_COLS.has(k)) return (Number(o[k]) || 0).toFixed(3);
  if (k === 'tds') return o.tds;
  return o[k] ?? '';
};
const rs = (n) => `₹${(Number(n) || 0).toLocaleString('en-IN')}`;
const nk = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const isoDate = (v) => {
  if (typeof v === 'number') {
    const p = XLSX.SSF.parse_date_code(v);
    if (p) return [p.y, p.m, p.d].map((x) => String(x).padStart(2, '0')).join('-');
  }
  const m = String(v || '').trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : String(v || '').trim();
};

const EMPTY_FORM = {
  date: '', buyer: '', seller: '', from: '', item: '', vehicle: '',
  qty: '', rcvd: '', rate: '', freight: '', adv: '', srate: '',
  inv: '', trans: '', pan: '', bdate: '', binv: '', tdsp: '1',
};

export default function FreightReportSystem() {
  const [data, setData] = useState(() => {
    try {
      const s = localStorage.getItem(STORAGE_KEY);
      if (s) return JSON.parse(s);
    } catch {
      // ignore
    }
    return DEFAULT_DATA;
  });

  const [q, setQ] = useState('');
  const [buyerFlt, setBuyerFlt] = useState('');
  const [sellerFlt, setSellerFlt] = useState('');
  const [fromFlt, setFromFlt] = useState('');
  const [itemFlt, setItemFlt] = useState('');
  const [transFlt, setTransFlt] = useState('');
  const [d1, setD1] = useState('');
  const [d2, setD2] = useState('');
  const [uploadMode, setUploadMode] = useState('m');
  const [selected, setSelected] = useState(() => new Set());

  const [viewIdx, setViewIdx] = useState(null);
  const [editIdx, setEditIdx] = useState(null); // null=closed, -1=new, >=0=edit
  const [form, setForm] = useState(EMPTY_FORM);
  const [openCombo, setOpenCombo] = useState(null);
  const [deletePreview, setDeletePreview] = useState(null);
  const [uploadPreview, setUploadPreview] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [excelModal, setExcelModal] = useState(false);
  const [excelCols, setExcelCols] = useState(() => new Set(COLS.map((c) => c[0])));

  const fileRef = useRef(null);

  const persist = (next) => {
    setData(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      alert('Could not save in this browser. Please download the Excel.');
    }
  };

  const options = useMemo(() => {
    const uniq = (k) => [...new Set(data.map((o) => String(o[k] || '')).filter(Boolean))].sort();
    return {
      buyer: uniq('buyer'),
      seller: uniq('seller'),
      from: uniq('from'),
      item: uniq('item'),
      vehicle: uniq('vehicle'),
      trans: uniq('trans'),
      pan: uniq('pan'),
    };
  }, [data]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return data
      .map((o, idx) => ({ o, idx }))
      .filter(({ o }) => {
        if (buyerFlt && o.buyer !== buyerFlt) return false;
        if (sellerFlt && o.seller !== sellerFlt) return false;
        if (fromFlt && o.from !== fromFlt) return false;
        if (itemFlt && o.item !== itemFlt) return false;
        if (transFlt && o.trans !== transFlt) return false;
        if (d1 && o.date < d1) return false;
        if (d2 && o.date > d2) return false;
        if (query) {
          const hay = COLS.map(([k]) => showVal(o, k)).join(' ').toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      });
  }, [data, q, buyerFlt, sellerFlt, fromFlt, itemFlt, transFlt, d1, d2]);

  const totals = useMemo(() => {
    const sum = (k) => {
      const v = filtered.reduce((a, { o }) => a + (Number(o[k]) || 0), 0);
      return QTY_COLS.has(k) ? v.toFixed(3) : v.toLocaleString('en-IN');
    };
    return {
      qty: sum('qty'),
      rcvd: sum('rcvd'),
      short: sum('short'),
      actual: sum('actual'),
      after: sum('after'),
      adv: sum('adv'),
      tds: sum('tds'),
      paid: sum('paid'),
    };
  }, [filtered]);

  const kpis = [
    ['Trips', filtered.length, 'text-slate-800'],
    ['Qty (MT)', totals.qty, 'text-blue-700'],
    ['Rcvd Qty (MT)', totals.rcvd, 'text-emerald-700'],
    ['Short Qty (MT)', totals.short, 'text-rose-600'],
    ['Actual Freight ₹', totals.actual, 'text-slate-800'],
    ['Advance ₹', totals.adv, 'text-amber-700'],
    ['TDS ₹', totals.tds, 'text-slate-700'],
    ['Total Paid ₹', totals.paid, 'text-indigo-700'],
  ];

  const allChecked = filtered.length > 0 && filtered.every(({ idx }) => selected.has(idx));

  const toggleAll = () => {
    if (allChecked) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filtered.map(({ idx }) => idx)));
    }
  };

  const toggleOne = (idx) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const openAdd = () => {
    setForm({ ...EMPTY_FORM });
    setEditIdx(-1);
  };

  const openEdit = (idx) => {
    const o = data[idx];
    setForm({
      date: o.date || '',
      buyer: o.buyer || '',
      seller: o.seller || '',
      from: o.from || '',
      item: o.item || '',
      vehicle: o.vehicle || '',
      qty: o.qty ?? '',
      rcvd: o.rcvd ?? '',
      rate: o.rate ?? '',
      freight: o.freight ?? '',
      adv: o.adv ?? '',
      srate: o.srate ?? '',
      inv: o.inv || '',
      trans: o.trans || '',
      pan: o.pan || '',
      bdate: o.bdate || '',
      binv: o.binv || '',
      tdsp: String(o.tdsp ?? 1),
    });
    setEditIdx(idx);
  };

  const previewCalc = useMemo(() => {
    const f = { ...form };
    if (f.rcvd === '') f.rcvd = f.qty;
    return calcRow(f);
  }, [form]);

  const handleSaveForm = (e) => {
    e.preventDefault();
    const f = { ...form };
    if (f.rcvd === '') f.rcvd = f.qty;
    const row = calcRow(f);
    if (editIdx === -1) {
      persist([...data, row]);
    } else {
      const next = [...data];
      next[editIdx] = row;
      persist(next);
    }
    setEditIdx(null);
  };

  const confirmDelete = () => {
    if (!deletePreview) return;
    const removeSet = new Set(deletePreview.indices);
    persist(data.filter((_, i) => !removeSet.has(i)));
    setSelected(new Set());
    setDeletePreview(null);
  };

  const handleFileUpload = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const buf = await f.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const out = [];
      wb.SheetNames.forEach((n) => {
        const a = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '' });
        const h = a.findIndex((r) => r.map(nk).includes('vehicle'));
        if (h < 0) return;
        const head = a[h].map(nk);
        a.slice(h + 1).forEach((r) => {
          const g = (l) => {
            const i = head.indexOf(nk(l));
            return i < 0 ? '' : r[i];
          };
          if (!String(g('Vehicle')).trim()) return;
          const o = {};
          COLS.filter((c) => c[2] !== 'c').forEach(([k, l, t]) => {
            o[k] = t === 'date' ? isoDate(g(l)) : t === 'number' ? g(l) : String(g(l)).trim();
          });
          if (o.rcvd === '') o.rcvd = o.qty;
          const tds = Number(g('Tds 1%/2%')) || 0;
          o.tdsp = 1;
          const firstCalc = calcRow(o);
          if (g('Tds 1%/2%') !== '') {
            o.tdsp = firstCalc.after ? Math.round((tds / firstCalc.after) * 100) : 0;
          }
          const calculated = calcRow(o);
          const fp = g('Total Paid');
          calculated._chk = fp !== '' && Math.abs(Number(fp) - calculated.paid) > 1 ? fp : null;
          out.push(calculated);
        });
      });
      if (!out.length) throw new Error('No rows with a "Vehicle" column found');
      const keyFn = (o) => `${o.inv}|${o.vehicle}${o.inv ? '' : o.date}`;
      const existingMap = new Map(data.map((o) => [keyFn(o), o]));
      setUploadPreview({
        fileName: f.name,
        rows: out,
        replace: uploadMode === 'r',
        existingMap,
        keyFn,
      });
    } catch (err) {
      setUploadError(err.message || 'Upload failed');
    } finally {
      e.target.value = '';
    }
  };

  const confirmUpload = () => {
    if (!uploadPreview) return;
    const { rows, replace, existingMap, keyFn } = uploadPreview;
    const cleanRows = rows.map(({ _chk, ...rest }) => rest);
    if (replace) {
      persist(cleanRows);
    } else {
      const m = new Map(existingMap);
      cleanRows.forEach((o) => m.set(keyFn(o), o));
      persist([...m.values()]);
    }
    setSelected(new Set());
    setUploadPreview(null);
  };

  const handleExcelDownload = () => {
    const activeCols = COLS.filter(([k]) => excelCols.has(k));
    if (!activeCols.length) return;
    const wb = XLSX.utils.book_new();
    const aoa = [
      activeCols.map((c) => c[1]),
      ...filtered.map(({ o }) => activeCols.map(([k, , t]) => (t === 'date' ? dmy(o[k]) : o[k]))),
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Freight');
    XLSX.writeFile(wb, 'Freight_Report.xlsx');
    setExcelModal(false);
  };

  const clearFilters = () => {
    setQ('');
    setBuyerFlt('');
    setSellerFlt('');
    setFromFlt('');
    setItemFlt('');
    setTransFlt('');
    setD1('');
    setD2('');
  };

  const comboFields = new Set(['buyer', 'seller', 'from', 'item', 'vehicle', 'trans', 'pan']);
  const requiredFields = new Set(['date', 'buyer', 'vehicle', 'qty', 'freight']);

  return (
    <div className="w-full max-w-full px-3 sm:px-5 py-4 space-y-4">
      {/* Header */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-black text-[#e7000b] tracking-tight">
            Freight Report System
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            Vehicle-wise Freight, Shortage, TDS & Payment Tracking
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openAdd}
            className="px-3.5 py-2 rounded-lg bg-[#e7000b] hover:bg-[#c80009] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus size={14} /> Add Entry
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Upload size={14} /> Upload Excel
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".xls,.xlsx,.csv"
            className="hidden"
            onChange={handleFileUpload}
          />

          <button
            type="button"
            disabled={!selected.size}
            onClick={() => {
              const indices = [...selected];
              setDeletePreview({ indices, rows: indices.map((i) => data[i]).filter(Boolean) });
            }}
            className="px-3.5 py-2 rounded-lg bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 disabled:opacity-40 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 size={14} /> Delete selected{selected.size ? ` (${selected.size})` : ''}
          </button>

          <button
            type="button"
            onClick={() => setExcelModal(true)}
            className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Download size={14} /> Download Excel
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-2xs grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-9 gap-2.5 items-center">
        <div className="col-span-2 relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search vehicle, invoice, party..."
            className="w-full pl-8 pr-3 py-2 text-xs font-semibold border border-slate-200 rounded-lg focus:outline-none focus:border-[#e7000b]"
          />
        </div>

        <select value={buyerFlt} onChange={(e) => setBuyerFlt(e.target.value)} className="px-2.5 py-2 text-xs font-semibold border border-slate-200 rounded-lg">
          <option value="">All buyers</option>
          {options.buyer.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>

        <select value={sellerFlt} onChange={(e) => setSellerFlt(e.target.value)} className="px-2.5 py-2 text-xs font-semibold border border-slate-200 rounded-lg">
          <option value="">All sellers</option>
          {options.seller.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>

        <select value={fromFlt} onChange={(e) => setFromFlt(e.target.value)} className="px-2.5 py-2 text-xs font-semibold border border-slate-200 rounded-lg">
          <option value="">All From</option>
          {options.from.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>

        <select value={itemFlt} onChange={(e) => setItemFlt(e.target.value)} className="px-2.5 py-2 text-xs font-semibold border border-slate-200 rounded-lg">
          <option value="">All items</option>
          {options.item.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>

        <select value={transFlt} onChange={(e) => setTransFlt(e.target.value)} className="px-2.5 py-2 text-xs font-semibold border border-slate-200 rounded-lg">
          <option value="">All transporters</option>
          {options.trans.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>

        <input type="date" value={d1} onChange={(e) => setD1(e.target.value)} title="From date" className="w-full min-w-0 px-2.5 py-2 text-xs font-semibold border border-slate-200 rounded-lg" />
        <div className="flex items-center gap-1.5 min-w-0">
          <input type="date" value={d2} onChange={(e) => setD2(e.target.value)} title="To date" className="flex-1 min-w-0 px-2 py-2 text-xs font-semibold border border-slate-200 rounded-lg" />
          <button
            type="button"
            onClick={clearFilters}
            title="Clear filters"
            className="shrink-0 px-2.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center cursor-pointer"
          >
            <RotateCcw size={13} />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
        {kpis.map(([label, val, cls]) => (
          <div key={label} className="bg-white rounded-xl p-3 border border-slate-200/80 border-t-4 border-t-[#e7000b] shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
              {label}
            </span>
            <div className={`text-base sm:text-lg font-black tracking-tight whitespace-nowrap ${cls}`}>
              {val}
            </div>
          </div>
        ))}
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="overflow-auto max-h-[62vh]">
          <table className="w-full border-collapse whitespace-nowrap text-xs">
            <thead className="sticky top-0 z-10 bg-slate-100 text-slate-800">
              <tr>
                <th className="border border-slate-200 px-2.5 py-2 text-center">
                  <input type="checkbox" checked={allChecked} onChange={toggleAll} className="h-3.5 w-3.5 accent-[#e7000b] cursor-pointer" />
                </th>
                <th className="border border-slate-200 px-2.5 py-2 text-center font-bold">Action</th>
                {COLS.map(([, heading]) => (
                  <th key={heading} className="border border-slate-200 px-2.5 py-2 text-center font-bold">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={24} className="py-10 text-center text-slate-400 font-semibold">
                    No records found
                  </td>
                </tr>
              ) : (
                filtered.map(({ o, idx }) => (
                  <tr key={idx} className="hover:bg-rose-50/40 transition-colors">
                    <td className="border border-slate-200 px-2.5 py-1.5 text-center">
                      <input
                        type="checkbox"
                        checked={selected.has(idx)}
                        onChange={() => toggleOne(idx)}
                        className="h-3.5 w-3.5 accent-[#e7000b] cursor-pointer"
                      />
                    </td>
                    <td className="border border-slate-200 px-2.5 py-1.5 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewIdx(idx)}
                          title="View"
                          className="p-1 rounded bg-rose-50 hover:bg-rose-100 text-[#e7000b] cursor-pointer"
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(idx)}
                          title="Edit"
                          className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] cursor-pointer flex items-center gap-1"
                        >
                          <Edit2 size={11} /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletePreview({ indices: [idx], rows: [o] })}
                          title="Delete"
                          className="px-2 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 font-semibold text-[11px] cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                    {COLS.map(([k]) => (
                      <td key={k} className="border border-slate-200 px-2.5 py-1.5 text-center text-slate-700">
                        {k === 'paid' ? <strong className="text-[#e7000b]">{o.paid}</strong> : showVal(o, k)}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
            <tfoot className="sticky bottom-0 z-10 bg-slate-100 font-bold text-slate-900">
              <tr>
                <td className="border border-slate-200 px-2.5 py-2" />
                <td className="border border-slate-200 px-2.5 py-2" />
                {COLS.map(([k]) => (
                  <td key={k} className="border border-slate-200 px-2.5 py-2 text-center">
                    {SUM_COLS.has(k) ? totals[k] : k === 'date' ? 'Total' : ''}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* View Modal */}
      {viewIdx !== null && data[viewIdx] && (() => {
        const vo = data[viewIdx];
        const detailRows = [
          ['Seller', vo.seller || '—'],
          ['Transporter', vo.trans || '—'],
          ['Qty. (MT)', showVal(vo, 'qty')],
          ['Pan No.', vo.pan || '—'],
          ['Rcvd Qty. (MT)', showVal(vo, 'rcvd')],
          ['Bilty Date', showVal(vo, 'bdate') || '—'],
          ['Short Qty. (MT)', showVal(vo, 'short')],
          ['Bilty Invoice', vo.binv || '—'],
          ['Rate', rs(vo.rate)],
          ['Short Rate', rs(vo.srate)],
          ['Freight rate', rs(vo.freight)],
          ['After Shortage', rs(vo.after)],
          ['Actual Freight', rs(vo.actual)],
          [`TDS (${vo.tdsp}%)`, `− ${rs(vo.tds)}`, 'text-rose-600'],
          ['Freight Advance', `− ${rs(vo.adv)}`, 'text-rose-600'],
          ['Total Paid', rs(vo.paid), 'text-indigo-700 font-black text-sm col-span-2 border-t-2 border-indigo-600 pt-2'],
        ];
        return (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setViewIdx(null)}>
            <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
              <div className="bg-gradient-to-r from-[#b80008] to-[#e7000b] px-6 py-4 text-white flex items-center justify-between">
                <div>
                  <span className="text-[11px] uppercase tracking-wider opacity-80 block">Vehicle No.</span>
                  <h2 className="text-xl font-black">{vo.vehicle || '—'}</h2>
                  <span className="text-xs opacity-80">{vo.inv || '—'} · {showVal(vo, 'date')}</span>
                </div>
                <div className="text-right">
                  <span className="text-[11px] uppercase tracking-wider opacity-80 block">Total Paid</span>
                  <h2 className="text-xl font-black">{rs(vo.paid)}</h2>
                </div>
              </div>

              <div className="mx-5 mt-4 px-4 py-3 bg-rose-50 rounded-xl flex flex-wrap items-center gap-4">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">From</span>
                  <span className="text-sm font-bold text-slate-800">{vo.from || '—'}</span>
                </div>
                <span className="text-[#e7000b] font-black text-lg">➜</span>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Buyer</span>
                  <span className="text-sm font-bold text-slate-800">{vo.buyer || '—'}</span>
                </div>
                <span className="ml-auto bg-[#e7000b] text-white px-3 py-1 rounded-full text-xs font-bold">
                  {vo.item || '—'}
                </span>
              </div>

              <div className="p-5">
                <div className="border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 text-xs">
                  {detailRows.map(([label, val, cls]) => (
                    <div key={label} className={`flex justify-between items-center py-1.5 border-b border-dashed border-slate-200 ${cls || ''}`}>
                      <span className="text-slate-500">{label}</span>
                      <span className="font-bold text-right">{val}</span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-end mt-4">
                  <button
                    type="button"
                    onClick={() => setViewIdx(null)}
                    className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Add / Edit Modal */}
      {editIdx !== null && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setEditIdx(null)}>
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="bg-gradient-to-r from-[#b80008] to-[#e7000b] px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-black text-base">{editIdx === -1 ? 'New Entry' : 'Edit Entry'}</h3>
              <button type="button" onClick={() => setEditIdx(null)} className="cursor-pointer"><X size={18} /></button>
            </div>

            <form onSubmit={handleSaveForm} className="overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 text-xs">
                {COLS.filter((c) => c[2] !== 'c').map(([k, label, type]) => {
                  const isReq = requiredFields.has(k);
                  const isCombo = comboFields.has(k);
                  const comboVals = isCombo ? (options[k] || []) : [];
                  const curVal = String(form[k] ?? '');
                  const filteredCombo = isCombo
                    ? comboVals.filter((v) => v.toLowerCase().includes(curVal.trim().toLowerCase()))
                    : [];

                  return (
                    <div key={k} className="relative">
                      <label className="font-semibold text-slate-600 block mb-1">
                        {label} {isReq && <span className="text-rose-600">*</span>}
                      </label>
                      <input
                        type={type || 'text'}
                        step="any"
                        required={isReq}
                        value={form[k] ?? ''}
                        autoComplete="off"
                        onFocus={() => isCombo && setOpenCombo(k)}
                        onBlur={() => setTimeout(() => setOpenCombo((prev) => (prev === k ? null : prev)), 150)}
                        onChange={(e) => {
                          const val = e.target.value;
                          setForm((prev) => {
                            const next = { ...prev, [k]: val };
                            if (k === 'trans') {
                              const found = data.find((d) => d.trans === val && d.pan);
                              if (found) next.pan = found.pan;
                            }
                            return next;
                          });
                        }}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-[#e7000b] focus:outline-none"
                      />
                      {isCombo && openCombo === k && (filteredCombo.length > 0 || curVal.trim()) && (
                        <div className="absolute left-0 right-0 top-full mt-1 z-20 max-h-44 overflow-auto bg-white border border-[#e7000b] rounded-lg shadow-lg">
                          {filteredCombo.map((v) => (
                            <div
                              key={v}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setForm((prev) => {
                                  const next = { ...prev, [k]: v };
                                  if (k === 'trans') {
                                    const found = data.find((d) => d.trans === v && d.pan);
                                    if (found) next.pan = found.pan;
                                  }
                                  return next;
                                });
                                setOpenCombo(null);
                              }}
                              className="px-3 py-1.5 hover:bg-rose-50 cursor-pointer text-slate-700"
                            >
                              {v}
                            </div>
                          ))}
                          {curVal.trim() && !comboVals.some((v) => v.toLowerCase() === curVal.trim().toLowerCase()) && (
                            <div
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setOpenCombo(null);
                              }}
                              className="px-3 py-1.5 text-[#e7000b] font-bold border-t border-slate-100 cursor-pointer"
                            >
                              + Add new &ldquo;{curVal.trim()}&rdquo;
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    TDS % <span className="text-rose-600">*</span>
                  </label>
                  <select
                    required
                    value={form.tdsp}
                    onChange={(e) => setForm((prev) => ({ ...prev, tdsp: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="">Select</option>
                    <option value="1">1</option>
                    <option value="2">2</option>
                    <option value="0">0</option>
                  </select>
                </div>
              </div>

              {/* Live Calculation Preview */}
              <div className="bg-rose-50 rounded-xl px-4 py-3 flex flex-wrap items-center gap-6">
                <div>
                  <span className="text-[10px] text-slate-500 block">Short Qty.</span>
                  <strong className="text-sm text-slate-800">{previewCalc.short.toFixed(3)}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Actual Freight</span>
                  <strong className="text-sm text-slate-800">{rs(previewCalc.actual)}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">After Shortage</span>
                  <strong className="text-sm text-slate-800">{rs(previewCalc.after)}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">TDS</span>
                  <strong className="text-sm text-slate-800">{rs(previewCalc.tds)}</strong>
                </div>
                <div className="ml-auto text-right">
                  <span className="text-[10px] text-[#e7000b] font-bold block">Total Paid</span>
                  <strong className="text-lg font-black text-[#e7000b]">{rs(previewCalc.paid)}</strong>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditIdx(null)}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#e7000b] hover:bg-[#c80009] text-white text-xs font-bold cursor-pointer"
                >
                  Save Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Preview Modal */}
      {deletePreview && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" onClick={() => setDeletePreview(null)}>
          <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-black text-sm text-slate-800">Delete {deletePreview.rows.length} entry(s)?</h3>
              <button type="button" onClick={() => setDeletePreview(null)} className="cursor-pointer"><X size={16} /></button>
            </div>
            <div className="p-5 max-h-[60vh] overflow-auto">
              <table className="w-full border-collapse text-xs">
                <thead className="bg-blue-100 text-indigo-950">
                  <tr>
                    {['Status', 'Date', 'Buyer', 'Vehicle', 'Qty', 'Total Paid', 'Sale Invoice'].map((h) => (
                      <th key={h} className="border border-slate-200 px-2.5 py-1.5">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {deletePreview.rows.map((o, i) => (
                    <tr key={i}>
                      <td className="border border-slate-200 px-2.5 py-1.5 text-center text-rose-600 font-bold">Delete</td>
                      <td className="border border-slate-200 px-2.5 py-1.5 text-center">{dmy(o.date)}</td>
                      <td className="border border-slate-200 px-2.5 py-1.5 text-center">{o.buyer}</td>
                      <td className="border border-slate-200 px-2.5 py-1.5 text-center">{o.vehicle}</td>
                      <td className="border border-slate-200 px-2.5 py-1.5 text-center">{o.qty}</td>
                      <td className="border border-slate-200 px-2.5 py-1.5 text-center">{o.paid}</td>
                      <td className="border border-slate-200 px-2.5 py-1.5 text-center">{o.inv}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-5 py-3 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setDeletePreview(null)} className="px-4 py-2 rounded-lg bg-slate-100 text-xs font-bold cursor-pointer">Cancel</button>
              <button type="button" onClick={confirmDelete} className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer">Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Preview Modal */}
      {uploadPreview && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" onClick={() => setUploadPreview(null)}>
          <div className="bg-white rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-black text-sm text-slate-800">Upload preview – {uploadPreview.fileName}</h3>
              <button type="button" onClick={() => setUploadPreview(null)} className="cursor-pointer"><X size={16} /></button>
            </div>
            <div className="p-5 space-y-3 max-h-[60vh] overflow-auto">
              <p className="text-xs text-slate-600 font-medium">
                {uploadPreview.rows.length} rows.{' '}
                {uploadPreview.replace
                  ? `All ${data.length} existing entries will be replaced.`
                  : 'Matching invoice + vehicle will be updated.'}
              </p>
              <table className="w-full border-collapse text-xs">
                <thead className="bg-blue-100 text-indigo-950">
                  <tr>
                    {['Status', 'Date', 'Buyer', 'Vehicle', 'Qty', 'Total Paid', 'Sale Invoice'].map((h) => (
                      <th key={h} className="border border-slate-200 px-2.5 py-1.5">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {uploadPreview.rows.map((o, i) => {
                    const statusText =
                      (!uploadPreview.replace && uploadPreview.existingMap.has(uploadPreview.keyFn(o)) ? 'Update' : 'New') +
                      (o._chk != null ? ` ⚠ file paid ${o._chk}` : '');
                    return (
                      <tr key={i}>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-center font-bold text-indigo-700">{statusText}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-center">{dmy(o.date)}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-center">{o.buyer}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-center">{o.vehicle}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-center">{o.qty}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-center">{o.paid}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-center">{o.inv}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-5 py-3 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setUploadPreview(null)} className="px-4 py-2 rounded-lg bg-slate-100 text-xs font-bold cursor-pointer">Cancel</button>
              <button type="button" onClick={confirmUpload} className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold cursor-pointer">Confirm & Save</button>
            </div>
          </div>
        </div>
      )}

      {/* Excel Column Toggle Modal */}
      {excelModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setExcelModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="bg-gradient-to-r from-[#b80008] to-[#e7000b] px-5 py-3.5 text-white flex items-center justify-between">
              <h3 className="font-black text-sm">Select Columns for Excel Download</h3>
              <button type="button" onClick={() => setExcelModal(false)} className="cursor-pointer"><X size={16} /></button>
            </div>
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 font-semibold">{excelCols.size} of {COLS.length} columns selected</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setExcelCols(new Set(COLS.map((c) => c[0])))}
                    className="text-[#e7000b] font-bold hover:underline cursor-pointer"
                  >
                    Select All
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => setExcelCols(new Set())}
                    className="text-slate-500 font-bold hover:underline cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-64 overflow-y-auto p-1">
                {COLS.map(([k, label]) => {
                  const checked = excelCols.has(k);
                  return (
                    <label
                      key={k}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                        checked ? 'bg-rose-50 border-[#e7000b]/40 text-slate-800' : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          setExcelCols((prev) => {
                            const next = new Set(prev);
                            if (next.has(k)) next.delete(k);
                            else next.add(k);
                            return next;
                          });
                        }}
                        className="h-3.5 w-3.5 accent-[#e7000b] cursor-pointer"
                      />
                      <span className="truncate">{label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="px-5 py-3 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setExcelModal(false)} className="px-4 py-2 rounded-lg bg-slate-100 text-xs font-bold cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                disabled={excelCols.size === 0}
                onClick={handleExcelDownload}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Download size={14} /> Download Excel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Error Modal */}
      {uploadError && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" onClick={() => setUploadError('')}>
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-black text-sm text-rose-600">Upload failed</h3>
            <p className="text-xs text-slate-700">{uploadError}</p>
            <div className="flex justify-end">
              <button type="button" onClick={() => setUploadError('')} className="px-4 py-2 rounded-lg bg-slate-100 text-xs font-bold cursor-pointer">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
