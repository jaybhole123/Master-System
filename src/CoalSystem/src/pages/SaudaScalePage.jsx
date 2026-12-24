import { useState, useEffect, useRef } from "react";
import { supabase } from "../utils/supabase";
import { showToast } from "../utils/toast";
import EditModal from "../components/EditModal";
import { Trash2, Edit, Search, Filter, FileText, FileSpreadsheet, Plus, Eye, X } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

export default function SaudaScalePage() {
  const [activeTab, setActiveTab] = useState("BUY"); // "BUY" or "SELL"
  const [buyData, setBuyData] = useState([]);
  const [sellData, setSellData] = useState([]);
  
  const UNIFIED_EXPORT_COLS = [
    "S.NO.", "TYPE", "FROM", "ORDER DT.", "GRADE/MINES", "BUYER / SELLER NAME",
    "ORDER QTY.", "BASIC RATE", "BALANCE / LINKED", "LIFTER", "FREIGHT",
    "F. RATE", "D.O.NO.", "DUE DATE", "REMARK"
  ];
  const LEDGER_EXPORT_COLS = [
    "S.NO.", "DATE", "TYPE", "PARTY NAME", "GRADE / MINES",
    "BUY QTY (+)", "SELL QTY (-)", "RUNNING BALANCE (MT)", "BASIC RATE (₹)"
  ];

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewItem, setViewItem] = useState(null);
  const [exportModal, setExportModal] = useState(null); // 'EXCEL' | 'PDF' | null
  const [exportScope, setExportScope] = useState("BOTH"); // 'BUY' | 'SELL' | 'BOTH'
  const [selectedExportCols, setSelectedExportCols] = useState(UNIFIED_EXPORT_COLS);
  const [selectedLedgerCols, setSelectedLedgerCols] = useState(LEDGER_EXPORT_COLS);
  const [viewMode, setViewMode] = useState("TABLE"); // 'TABLE' | 'LEDGER'
  const [editingItem, setEditingItem] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [filterGrade, setFilterGrade] = useState("");
  const [filterBuyer, setFilterBuyer] = useState("");
  const [filterSeller, setFilterSeller] = useState("");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [buyRes, sellRes] = await Promise.all([
        supabase.from("buy_sauda").select("*").order("created_at", { ascending: false }),
        supabase.from("sell_sauda").select("*, buy_sauda(*)").order("created_at", { ascending: false })
      ]);
      
      if (buyRes.error) throw buyRes.error;
      if (sellRes.error) throw sellRes.error;

      setBuyData(buyRes.data || []);
      setSellData(sellRes.data || []);
    } catch (err) {
      console.error("Error fetching data:", err);
      // It might error if tables don't exist yet, we will suppress it silently for UX
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async (formData) => {
    const parseNum = (val) => {
      if (!val) return 0;
      const parsed = parseFloat(val.toString().replace(/,/g, ""));
      return isNaN(parsed) ? 0 : parsed;
    };

    const parseDate = (val) => {
      if (!val || val === "-") return null;
      const d = new Date(val);
      if (isNaN(d)) return null;
      return d.toISOString().split("T")[0];
    };

    try {
      if (activeTab === "BUY") {
        const payload = {
          from_party: formData.from_party || null,
          order_date: parseDate(formData.order_date),
          grade_mines: formData.grade_mines || null,
          buyer_name: formData.buyer_name || null,
          buy_order_qty: parseNum(formData.buy_order_qty),
          buy_basic_rate: parseNum(formData.buy_basic_rate),
          lifter_transport: formData.lifter_transport || null,
          freight: formData.freight || null,
          freight_rate: parseNum(formData.freight_rate),
          do_no: formData.do_no || null,
          due_date: parseDate(formData.due_date),
          remark: formData.remark || null,
        };

        if (editingItem) {
          const { error } = await supabase.from("buy_sauda").update(payload).eq("id", editingItem.id);
          if (error) throw error;
          showToast("Buy entry updated successfully!");
        } else {
          const { error } = await supabase.from("buy_sauda").insert([payload]);
          if (error) throw error;
          showToast("Buy entry saved successfully!");
        }
      } else {
        // SELL TAB
        const sellQty = parseNum(formData.sell_order_qty);
        
        // Validation for remaining qty
        if (formData.buy_id) {
           const relatedBuy = buyData.find(b => b.id === formData.buy_id);
           if (relatedBuy) {
              const totalSold = sellData
                .filter(s => s.buy_id === formData.buy_id && (!editingItem || s.id !== editingItem.id))
                .reduce((sum, s) => sum + Number(s.sell_order_qty || 0), 0);
              const remainingQty = Number(relatedBuy.buy_order_qty || 0) - totalSold;
              
              if (sellQty > remainingQty) {
                 showToast(`Validation Error: Sell Qty (${sellQty}) cannot exceed Balance Qty (${remainingQty})`);
                 return;
              }
           }
        }

        const payload = {
          buy_id: formData.buy_id || null,
          from_party: formData.from_party || null,
          order_date: parseDate(formData.order_date),
          grade_mines: formData.grade_mines || null,
          seller_name: formData.seller_name || null,
          sell_order_qty: sellQty,
          sell_basic_rate: parseNum(formData.sell_basic_rate),
          lifter_transport: formData.lifter_transport || null,
          freight: formData.freight || null,
          freight_rate: parseNum(formData.freight_rate),
          do_no: formData.do_no || null,
          due_date: parseDate(formData.due_date),
          remark: formData.remark || null,
        };

        if (editingItem) {
          const { error } = await supabase.from("sell_sauda").update(payload).eq("id", editingItem.id);
          if (error) throw error;
          showToast("Sell entry updated successfully!");
        } else {
          const { error } = await supabase.from("sell_sauda").insert([payload]);
          if (error) throw error;
          showToast("Sell entry saved successfully!");
        }
      }
      
      fetchData();
      setIsModalOpen(false);
      setEditingItem(null);
    } catch (error) {
      console.error("Error saving data:", error);
      showToast("Error saving data");
    }
  };

  const handleDelete = async (id, type) => {
    if (!window.confirm(`Are you sure you want to delete this ${type} entry?`)) return;
    try {
      const table = type === "BUY" ? "buy_sauda" : "sell_sauda";
      const { error } = await supabase.from(table).delete().eq("id", id);
      if (error) throw error;
      showToast("Deleted successfully");
      fetchData();
    } catch (error) {
      console.error("Error deleting data:", error);
      showToast("Error deleting data");
    }
  };

  // Prepare UI Data
  const buyDataWithBalance = buyData.map(buy => {
    const relatedSells = sellData.filter(sell => sell.buy_id === buy.id);
    const soldQty = relatedSells.reduce((sum, sell) => sum + Number(sell.sell_order_qty || 0), 0);
    return {
      ...buy,
      balance_qty: Number(buy.buy_order_qty || 0) - soldQty,
      relatedSells
    };
  });

  // Filter Data
  const filteredBuyData = buyDataWithBalance.filter(row => {
    const term = searchTerm.toLowerCase();
    const matchesSearch = !term || 
      (row.from_party || "").toLowerCase().includes(term) ||
      (row.grade_mines || "").toLowerCase().includes(term) ||
      (row.buyer_name || "").toLowerCase().includes(term);
    const matchesGrade = !filterGrade || row.grade_mines === filterGrade;
    const matchesBuyer = !filterBuyer || row.buyer_name === filterBuyer;
    return matchesSearch && matchesGrade && matchesBuyer;
  });

  const filteredSellData = sellData.filter(row => {
    const term = searchTerm.toLowerCase();
    const buyRef = row.buy_sauda || {};
    const matchesSearch = !term || 
      (row.do_no || "").toLowerCase().includes(term) ||
      (row.seller_name || "").toLowerCase().includes(term) ||
      (buyRef.buyer_name || "").toLowerCase().includes(term);
    const matchesSeller = !filterSeller || row.seller_name === filterSeller;
    const matchesBuyer = !filterBuyer || buyRef.buyer_name === filterBuyer;
    const matchesGrade = !filterGrade || buyRef.grade_mines === filterGrade;
    return matchesSearch && matchesSeller && matchesBuyer && matchesGrade;
  });

  // Columns for Modals
  const buyOptions = buyDataWithBalance.map(b => ({
    value: b.id,
    label: `${b.buyer_name || 'Unknown'} - ${b.grade_mines || 'No Grade'} (${b.balance_qty} MT Left)`
  }));

  const uniqueBuyOpts = (field) =>
    [...new Set(buyData.map((b) => (b[field] || "").trim()).filter(Boolean))].sort();

  const buyModalColumns = [
    { key: "from_party", label: "FROM", type: "select", options: uniqueBuyOpts("from_party") },
    { key: "order_date", label: "ORDER DT.", type: "date" },
    { key: "grade_mines", label: "GRADE/MINES", type: "select", options: uniqueBuyOpts("grade_mines") },
    { key: "buyer_name", label: "BUYER NAME", type: "select", options: uniqueBuyOpts("buyer_name") },
    { key: "buy_order_qty", label: "BUY ORDER QTY.", type: "number" },
    { key: "buy_basic_rate", label: "BUY BASIC RATE", type: "number" },
    { key: "lifter_transport", label: "LIFTER/TRANSPORT", type: "select", options: uniqueBuyOpts("lifter_transport") },
    { key: "freight", label: "FREIGHT", type: "select", options: uniqueBuyOpts("freight") },
    { key: "freight_rate", label: "FREIGHT RATE", type: "number" },
    { key: "do_no", label: "D.O.NO.", type: "text" },
    { key: "due_date", label: "DUE DATE", type: "date" },
    { key: "remark", label: "REMARK", type: "text" },
  ];

  const uniqueSellOpts = (field) =>
    [...new Set(sellData.map((s) => (s[field] || "").trim()).filter(Boolean))].sort();

  const sellModalColumns = [
    { key: "from_party", label: "FROM", type: "select", options: uniqueSellOpts("from_party") },
    { key: "order_date", label: "ORDER DT.", type: "date" },
    { key: "grade_mines", label: "GRADE/MINES", type: "select", options: uniqueSellOpts("grade_mines") },
    { key: "seller_name", label: "SELLER NAME", type: "select", options: uniqueSellOpts("seller_name") },
    { key: "sell_order_qty", label: "SELL ORDER QTY.", type: "number" },
    { key: "sell_basic_rate", label: "SELL BASIC RATE", type: "number" },
    { key: "buy_id", label: "DISPATCH", type: "dropdown", options: buyOptions },
    { key: "lifter_transport", label: "LIFTER/TRANSPORT", type: "select", options: uniqueSellOpts("lifter_transport") },
    { key: "freight", label: "FREIGHT", type: "select", options: uniqueSellOpts("freight") },
    { key: "freight_rate", label: "FREIGHT RATE", type: "number" },
    { key: "do_no", label: "D.O.NO.", type: "text" },
    { key: "due_date", label: "DUE DATE", type: "date" },
    { key: "remark", label: "REMARK", type: "text" },
  ];

  const uniqueGrades = [...new Set(buyData.map(d => d.grade_mines).filter(Boolean))];
  const uniqueBuyers = [...new Set(buyData.map(d => d.buyer_name).filter(Boolean))];
  const uniqueSellers = [...new Set(sellData.map(d => d.seller_name).filter(Boolean))];

  const fmtDateDDMMYY = (val) => {
    if (!val) return "-";
    const s = String(val).trim();
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
    const d = new Date(s);
    if (isNaN(d.getTime())) return s;
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = String(d.getFullYear());
    return `${dd}-${mm}-${yyyy}`;
  };

  const filterRowCols = (row, cols) => {
    const out = {};
    cols.forEach((c) => { out[c] = row[c]; });
    return out;
  };

  const getUnifiedExportRows = () => {
    const combined = [
      ...(exportScope === "BUY" || exportScope === "BOTH" ? filteredBuyData.map((r) => ({ ...r, _saudaType: "BUY" })) : []),
      ...(exportScope === "SELL" || exportScope === "BOTH" ? filteredSellData.map((r) => ({ ...r, _saudaType: "SELL" })) : []),
    ].sort((a, b) => new Date(b.order_date || 0) - new Date(a.order_date || 0));

    const cols = selectedExportCols.length ? selectedExportCols : UNIFIED_EXPORT_COLS;
    return combined.map((r, i) => {
      const isBuy = r._saudaType === "BUY";
      return filterRowCols({
        "S.NO.": i + 1,
        "TYPE": r._saudaType,
        "FROM": r.from_party || "-",
        "ORDER DT.": fmtDateDDMMYY(r.order_date),
        "GRADE/MINES": r.grade_mines || "-",
        "BUYER / SELLER NAME": isBuy ? (r.buyer_name || "-") : (r.seller_name || "-"),
        "ORDER QTY.": isBuy ? (r.buy_order_qty || 0) : (r.sell_order_qty || 0),
        "BASIC RATE": isBuy ? (r.buy_basic_rate || 0) : (r.sell_basic_rate || 0),
        "BALANCE / LINKED": isBuy
          ? (r.balance_qty ?? 0)
          : (r.buy_sauda ? `${r.buy_sauda.buyer_name} (${r.buy_sauda.grade_mines})` : "-"),
        "LIFTER": r.lifter_transport || "-",
        "FREIGHT": r.freight || "-",
        "F. RATE": r.freight_rate || 0,
        "D.O.NO.": r.do_no || "-",
        "DUE DATE": fmtDateDDMMYY(r.due_date),
        "REMARK": r.remark || "-",
      }, cols);
    });
  };

  const getLedgerExportRows = () => {
    const ledgerChrono = [
      ...(exportScope === "BUY" || exportScope === "BOTH" ? filteredBuyData.map((r) => ({ ...r, _saudaType: "BUY" })) : []),
      ...(exportScope === "SELL" || exportScope === "BOTH" ? filteredSellData.map((r) => ({ ...r, _saudaType: "SELL" })) : []),
    ].sort((a, b) => new Date(a.order_date || 0) - new Date(b.order_date || 0));

    let runningBal = 0;
    return ledgerChrono.map((r) => {
      const isBuy = r._saudaType === "BUY";
      const buyQ = isBuy ? (Number(r.buy_order_qty) || 0) : 0;
      const sellQ = !isBuy ? (Number(r.sell_order_qty) || 0) : 0;
      runningBal += buyQ - sellQ;
      return { ...r, _buyQ: buyQ, _sellQ: sellQ, _runningBal: runningBal };
    }).reverse().map((row, i) => {
      const isBuy = row._saudaType === "BUY";
      const cols = selectedLedgerCols.length ? selectedLedgerCols : LEDGER_EXPORT_COLS;
      return filterRowCols({
        "S.NO.": i + 1,
        "DATE": fmtDateDDMMYY(row.order_date),
        "TYPE": row._saudaType,
        "PARTY NAME": isBuy ? (row.buyer_name || "-") : (row.seller_name || "-"),
        "GRADE / MINES": row.grade_mines || "-",
        "BUY QTY (+)": row._buyQ ? `+${row._buyQ}` : "-",
        "SELL QTY (-)": row._sellQ ? `-${row._sellQ}` : "-",
        "RUNNING BALANCE (MT)": `${row._runningBal} MT`,
        "BASIC RATE (₹)": isBuy ? (row.buy_basic_rate || "-") : (row.sell_basic_rate || "-"),
      }, cols);
    });
  };

  const executeExport = (format) => {
    setExportModal(null);
    const isLedger = viewMode === "LEDGER";
    const rows = isLedger ? getLedgerExportRows() : getUnifiedExportRows();
    if (format === "EXCEL") {
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, isLedger ? "Sauda Ledger" : "Sauda Report");
      XLSX.writeFile(wb, isLedger ? "Sauda_Ledger_Report.xlsx" : "Sauda_Report.xlsx");
      return;
    }

    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    doc.setFontSize(13);
    doc.setTextColor(180, 0, 15);
    doc.text(isLedger ? "SAUDA LEDGER REPORT" : "SAUDA REPORT (BUY & SELL)", 10, 12);
    const head = [Object.keys(rows[0] || { "S.NO.": 1 })];
    const body = rows.map((r) => Object.values(r));
    autoTable(doc, {
      head,
      body,
      startY: 18,
      margin: { left: 8, right: 8 },
      styles: { fontSize: isLedger ? 8 : 6.2, cellPadding: 1.5, overflow: "linebreak" },
      headStyles: { fillColor: [200, 16, 46], textColor: 255, fontStyle: "bold" },
    });
    doc.save(isLedger ? "Sauda_Ledger_Report.pdf" : "Sauda_Report.pdf");
  };

  return (
    <div style={{ maxWidth: "1400px", margin: "0 auto", padding: "0 10px" }}>
      {/* Header and Tabs */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px", flexWrap: "wrap", gap: "16px" }}>
        <div>
          <h2 style={{ margin: 0, color: "var(--ember)", fontFamily: "var(--font-display)", fontSize: "28px" }}>SAUDA</h2>
          <p style={{ margin: "4px 0 0 0", color: "var(--muted)", fontSize: "14px" }}>Manage Buy and Sell Sauda separately.</p>
        </div>

        <div>
          <button
            className="btn"
            style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 20px", fontWeight: "600", borderRadius: "8px", background: "var(--ember)" }}
            onClick={() => {
              setEditingItem(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={18} />
            <span>Add {activeTab === "BUY" ? "Buy" : "Sell"}</span>
          </button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px", marginBottom: "24px" }}>
        <div style={{ padding: "20px", background: "var(--panel)", border: "1px solid var(--line)", borderRadius: "12px" }}>
          <span style={{ fontSize: "12px", fontWeight: "600", color: "var(--muted)", textTransform: "uppercase" }}>Total Buy Qty</span>
          <div style={{ fontSize: "24px", fontWeight: "700", color: "var(--text)" }}>
            {filteredBuyData.reduce((sum, r) => sum + (r.buy_order_qty || 0), 0).toLocaleString()} MT
          </div>
        </div>
        <div style={{ padding: "20px", background: "var(--panel)", border: "1px solid var(--line)", borderRadius: "12px" }}>
          <span style={{ fontSize: "12px", fontWeight: "600", color: "var(--muted)", textTransform: "uppercase" }}>Total Sell Qty</span>
          <div style={{ fontSize: "24px", fontWeight: "700", color: "var(--text)" }}>
             {filteredSellData.reduce((sum, r) => sum + (r.sell_order_qty || 0), 0).toLocaleString()} MT
          </div>
        </div>
        <div style={{ padding: "20px", background: "var(--panel)", border: "1px solid var(--line)", borderRadius: "12px" }}>
          <span style={{ fontSize: "12px", fontWeight: "600", color: "var(--muted)", textTransform: "uppercase" }}>Total Balance</span>
          <div style={{ fontSize: "24px", fontWeight: "700", color: "var(--ember-bright)" }}>
            {(
              filteredBuyData.reduce((sum, r) => sum + (Number(r.buy_order_qty) || 0), 0) -
              filteredSellData.reduce((sum, r) => sum + (Number(r.sell_order_qty) || 0), 0)
            ).toLocaleString()} MT
          </div>
        </div>
      </div>

      <div style={{ 
        background: "var(--panel)", 
        padding: "16px 20px", 
        borderRadius: "12px", 
        boxShadow: "0 2px 10px rgba(0,0,0,0.05)",
        border: "1px solid var(--line)",
        display: "flex", 
        gap: "16px", 
        marginBottom: "24px",
        flexWrap: "wrap",
        alignItems: "center"
      }}>
        <div style={{ display: "flex", alignItems: "center", background: "var(--bg)", borderRadius: "8px", border: "1px solid var(--line)", padding: "0 12px", flex: "1 1 300px" }}>
          <Search size={18} color="var(--muted)" />
          <input
            type="text"
            placeholder="Search..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ padding: "10px", border: "none", background: "transparent", outline: "none", width: "100%", fontSize: "14px", color: "var(--text)" }}
          />
        </div>
        
        <div style={{ display: "flex", flex: "1 1 auto", flexWrap: "wrap", alignItems: "center", gap: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Filter size={16} color="var(--muted)" />
            <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--muted)", textTransform: "uppercase" }}>Filters:</span>
          </div>

          <select
            value={filterGrade}
            onChange={(e) => setFilterGrade(e.target.value)}
            style={{ flex: "1 1 120px", padding: "10px 14px", borderRadius: "8px", border: "1px solid var(--line)", background: "var(--bg)", outline: "none", fontSize: "14px", minWidth: "120px", color: "var(--text)", cursor: "pointer" }}
          >
            <option value="">All GRADE/MINES</option>
            {uniqueGrades.map((g, i) => <option key={i} value={g}>{g}</option>)}
          </select>

          <select
            value={filterBuyer}
            onChange={(e) => setFilterBuyer(e.target.value)}
            style={{ flex: "1 1 120px", padding: "10px 14px", borderRadius: "8px", border: "1px solid var(--line)", background: "var(--bg)", outline: "none", fontSize: "14px", minWidth: "120px", color: "var(--text)", cursor: "pointer" }}
          >
            <option value="">All BUYERS</option>
            {uniqueBuyers.map((b, i) => <option key={i} value={b}>{b}</option>)}
          </select>

          <select
            value={filterSeller}
            onChange={(e) => setFilterSeller(e.target.value)}
            style={{ flex: "1 1 120px", padding: "10px 14px", borderRadius: "8px", border: "1px solid var(--line)", background: "var(--bg)", outline: "none", fontSize: "14px", minWidth: "120px", color: "var(--text)", cursor: "pointer" }}
          >
            <option value="">All SELLERS</option>
            {uniqueSellers.map((s, i) => <option key={i} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px", marginBottom: "16px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <div style={{ display: "flex", gap: "4px", background: "var(--panel)", padding: "4px", borderRadius: "10px", border: "1px solid var(--line)" }}>
            <button
              type="button"
              onClick={() => setViewMode("TABLE")}
              style={{
                padding: "6px 16px",
                borderRadius: "6px",
                border: "none",
                fontWeight: "700",
                fontSize: "12px",
                cursor: "pointer",
                background: viewMode === "TABLE" ? "var(--ember)" : "transparent",
                color: viewMode === "TABLE" ? "white" : "var(--muted)",
              }}
            >
              All Records ({filteredBuyData.length + filteredSellData.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode("LEDGER")}
              style={{
                padding: "6px 16px",
                borderRadius: "6px",
                border: "none",
                fontWeight: "700",
                fontSize: "12px",
                cursor: "pointer",
                background: viewMode === "LEDGER" ? "var(--ember)" : "transparent",
                color: viewMode === "LEDGER" ? "white" : "var(--muted)",
              }}
            >
              Ledger
            </button>
          </div>
        </div>
        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <button
            type="button"
            onClick={() => setExportModal("EXCEL")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold cursor-pointer transition-colors"
          >
            <FileSpreadsheet size={15} /> Excel
          </button>
          <button
            type="button"
            onClick={() => setExportModal("PDF")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-[#e7000b] border border-red-200 text-xs font-bold cursor-pointer transition-colors"
          >
            <FileText size={15} /> PDF
          </button>
        </div>
      </div>

      <div className="panel" style={{ padding: "0", overflow: "hidden" }}>
        <div className="tableWrap" style={{ overflowX: "auto", width: "100%" }}>
          {(() => {
            if (viewMode === "LEDGER") {
              const ledgerChrono = [
                ...filteredBuyData.map((r) => ({ ...r, _saudaType: "BUY" })),
                ...filteredSellData.map((r) => ({ ...r, _saudaType: "SELL" })),
              ].sort((a, b) => new Date(a.order_date || 0) - new Date(b.order_date || 0));

              let runningBal = 0;
              const ledgerRows = ledgerChrono.map((r) => {
                const isBuy = r._saudaType === "BUY";
                const buyQ = isBuy ? (Number(r.buy_order_qty) || 0) : 0;
                const sellQ = !isBuy ? (Number(r.sell_order_qty) || 0) : 0;
                runningBal += buyQ - sellQ;
                return { ...r, _buyQ: buyQ, _sellQ: sellQ, _runningBal: runningBal };
              }).reverse();

              return (
                <table className="stable">
                  <thead>
                    <tr>
                      <th>S.NO.</th>
                      <th>DATE</th>
                      <th>TYPE</th>
                      <th>PARTY NAME</th>
                      <th>GRADE / MINES</th>
                      <th>BUY QTY (+)</th>
                      <th>SELL QTY (-)</th>
                      <th>RUNNING BALANCE (MT)</th>
                      <th>BASIC RATE (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledgerRows.length === 0 ? (
                      <tr><td colSpan={9} style={{ textAlign: "center" }}>No ledger entries found.</td></tr>
                    ) : (
                      ledgerRows.map((row, i) => {
                        const isBuy = row._saudaType === "BUY";
                        return (
                          <tr key={`ledger-${row._saudaType}-${row.id}`}>
                            <td data-label="S.NO.">{i + 1}</td>
                            <td data-label="DATE">{fmtDateDDMMYY(row.order_date)}</td>
                            <td data-label="TYPE">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${isBuy ? "bg-blue-50 text-blue-700 border-blue-200" : "bg-red-50 text-[#e7000b] border-red-200"}`}>
                                {row._saudaType}
                              </span>
                            </td>
                            <td data-label="PARTY NAME" style={{ fontWeight: "bold", color: isBuy ? "var(--text)" : "var(--ember)" }}>
                              {isBuy ? (row.buyer_name || "-") : (row.seller_name || "-")}
                            </td>
                            <td data-label="GRADE / MINES">{row.grade_mines || "-"}</td>
                            <td data-label="BUY QTY (+)" style={{ fontWeight: "bold", color: "#2563eb" }}>
                              {row._buyQ ? `+${row._buyQ.toLocaleString()}` : "-"}
                            </td>
                            <td data-label="SELL QTY (-)" style={{ fontWeight: "bold", color: "#e7000b" }}>
                              {row._sellQ ? `-${row._sellQ.toLocaleString()}` : "-"}
                            </td>
                            <td data-label="RUNNING BALANCE (MT)" style={{ fontWeight: "900", color: row._runningBal >= 0 ? "#10b981" : "#e7000b" }}>
                              {row._runningBal.toLocaleString()} MT
                            </td>
                            <td data-label="BASIC RATE (₹)">{isBuy ? (row.buy_basic_rate || "-") : (row.sell_basic_rate || "-")}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              );
            }

            const combinedRows = [
              ...filteredBuyData.map((r) => ({ ...r, _saudaType: "BUY" })),
              ...filteredSellData.map((r) => ({ ...r, _saudaType: "SELL" })),
            ].sort((a, b) => new Date(b.order_date || 0) - new Date(a.order_date || 0));

            return (
              <table className="stable">
                <thead>
                  <tr>
                    <th>S.NO.</th>
                    <th>VIEW</th>
                    <th>TYPE</th>
                    <th>FROM</th>
                    <th>ORDER DT.</th>
                    <th>GRADE/MINES</th>
                    <th>BUYER / SELLER NAME</th>
                    <th>ORDER QTY.</th>
                    <th>BASIC RATE</th>
                    <th>BALANCE / LINKED</th>
                    <th>LIFTER</th>
                    <th>FREIGHT</th>
                    <th>F. RATE</th>
                    <th>D.O.NO.</th>
                    <th>DUE DATE</th>
                    <th>REMARK</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {combinedRows.length === 0 ? (
                    <tr><td colSpan={17} style={{ textAlign: "center" }}>No records found.</td></tr>
                  ) : (
                    combinedRows.map((row, i) => {
                      const isBuy = row._saudaType === "BUY";
                      return (
                        <tr key={`${row._saudaType}-${row.id}`}>
                          <td data-label="S.NO.">{i + 1}</td>
                          <td data-label="VIEW">
                            <button
                              type="button"
                              onClick={() => setViewItem({ type: row._saudaType, row })}
                              className="w-8 h-8 rounded-full bg-red-50 text-[#e7000b] hover:bg-red-100 border border-red-200 inline-flex items-center justify-center transition-colors cursor-pointer"
                              title="View Details"
                            >
                              <Eye size={15} />
                            </button>
                          </td>
                          <td data-label="TYPE">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${isBuy ? "bg-blue-50 text-blue-700 border-blue-200" : "bg-red-50 text-[#e7000b] border-red-200"}`}>
                              {row._saudaType}
                            </span>
                          </td>
                          <td data-label="FROM">{row.from_party || "-"}</td>
                          <td data-label="ORDER DT.">{fmtDateDDMMYY(row.order_date)}</td>
                          <td data-label="GRADE/MINES">{row.grade_mines || "-"}</td>
                          <td data-label="BUYER / SELLER NAME" style={{ fontWeight: "bold", color: isBuy ? "var(--text)" : "var(--ember)" }}>
                            {isBuy ? (row.buyer_name || "-") : (row.seller_name || "-")}
                          </td>
                          <td data-label="ORDER QTY.">{isBuy ? (row.buy_order_qty || "-") : (row.sell_order_qty || "-")}</td>
                          <td data-label="BASIC RATE">{isBuy ? (row.buy_basic_rate || "-") : (row.sell_basic_rate || "-")}</td>
                          <td data-label="BALANCE / LINKED" style={{ fontWeight: "bold", color: isBuy && row.balance_qty > 0 ? "#10b981" : "var(--muted)" }}>
                            {isBuy ? row.balance_qty : (row.buy_sauda ? `${row.buy_sauda.buyer_name} (${row.buy_sauda.grade_mines})` : "-")}
                          </td>
                          <td data-label="LIFTER">{row.lifter_transport || "-"}</td>
                          <td data-label="FREIGHT">{row.freight || "-"}</td>
                          <td data-label="F. RATE">{row.freight_rate || "-"}</td>
                          <td data-label="D.O.NO.">{row.do_no || "-"}</td>
                          <td data-label="DUE DATE">{fmtDateDDMMYY(row.due_date)}</td>
                          <td data-label="REMARK">{row.remark || "-"}</td>
                          <td data-label="ACTIONS">
                            <div style={{ display: "flex", gap: "8px", justifyContent: "center" }}>
                              <button onClick={() => { setActiveTab(row._saudaType); setEditingItem(row); setIsModalOpen(true); }} className="btn ghost" style={{ padding: "4px", color: "var(--primary)" }}><Edit size={16} /></button>
                              <button onClick={() => handleDelete(row.id, row._saudaType)} className="btn ghost" style={{ padding: "4px", color: "var(--danger)" }}><Trash2 size={16} /></button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            );
          })()}
        </div>
      </div>

      <EditModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setEditingItem(null); }}
        onSave={handleSave}
        title={editingItem ? `Edit ${activeTab} Sauda` : `Add ${activeTab} Sauda`}
        initialData={editingItem}
        columns={activeTab === "BUY" ? buyModalColumns : sellModalColumns}
        tableName={activeTab === "BUY" ? "buy_sauda" : "sell_sauda"}
        showPdfUpload={false}
        headerTabs={[
          { key: "BUY", label: "Add BUY Sauda" },
          { key: "SELL", label: "Add SELL Sauda" },
        ]}
        activeHeaderTab={activeTab}
        onHeaderTabChange={setActiveTab}
      />

      {exportModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setExportModal(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#8f0009] to-[#e7000b] px-5 py-3.5 flex items-center justify-between text-white">
              <h3 className="text-sm font-black">Download {exportModal} Report</h3>
              <button
                type="button"
                onClick={() => setExportModal(null)}
                className="w-7 h-7 rounded-lg bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Column Toggles */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                    Select Columns ({viewMode === "LEDGER" ? selectedLedgerCols.length : selectedExportCols.length})
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        viewMode === "LEDGER"
                          ? setSelectedLedgerCols(LEDGER_EXPORT_COLS)
                          : setSelectedExportCols(UNIFIED_EXPORT_COLS)
                      }
                      className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        viewMode === "LEDGER"
                          ? setSelectedLedgerCols(["S.NO."])
                          : setSelectedExportCols(["S.NO."])
                      }
                      className="text-[11px] font-bold text-slate-400 hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 bg-slate-50 p-3 rounded-xl border border-slate-200 max-h-44 overflow-y-auto">
                  {(viewMode === "LEDGER" ? LEDGER_EXPORT_COLS : UNIFIED_EXPORT_COLS).map((col) => {
                    const checked =
                      viewMode === "LEDGER"
                        ? selectedLedgerCols.includes(col)
                        : selectedExportCols.includes(col);
                    return (
                      <label key={col} className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            if (viewMode === "LEDGER") {
                              setSelectedLedgerCols((prev) =>
                                prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
                              );
                            } else {
                              setSelectedExportCols((prev) =>
                                prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
                              );
                            }
                          }}
                          className="rounded accent-[#e7000b] cursor-pointer"
                        />
                        <span className="truncate">{col}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-1.5">
                  {[
                    { key: "BUY", label: "Only Buy" },
                    { key: "SELL", label: "Only Sell" },
                    { key: "BOTH", label: "Both" },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setExportScope(opt.key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                        exportScope === opt.key
                          ? "bg-[#e7000b] text-white border-[#e7000b]"
                          : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExportModal(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => executeExport(exportModal)}
                    className="px-5 py-2 rounded-xl bg-[#e7000b] hover:bg-[#c50009] text-white text-xs font-bold cursor-pointer transition-colors"
                  >
                    Download {exportModal}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {viewItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setViewItem(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#8f0009] to-[#e7000b] px-6 py-4 flex items-center justify-between text-white">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-red-100 block">
                  {viewItem.type === "BUY" ? "Buy Sauda Details" : "Sell Sauda Details"}
                </span>
                <h3 className="text-lg font-black mt-0.5">
                  {viewItem.type === "BUY"
                    ? viewItem.row.buyer_name || "Buy Sauda"
                    : viewItem.row.seller_name || "Sell Sauda"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setViewItem(null)}
                className="w-8 h-8 rounded-lg bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* KPI Strip */}
            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto bg-slate-50/60">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white rounded-xl p-3.5 border border-blue-100 shadow-2xs">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">
                    {viewItem.type === "BUY" ? "Buy Order Qty" : "Sell Order Qty"}
                  </span>
                  <div className="text-lg font-black text-blue-600 mt-1">
                    {viewItem.type === "BUY"
                      ? `${viewItem.row.buy_order_qty || 0} MT`
                      : `${viewItem.row.sell_order_qty || 0} MT`}
                  </div>
                </div>
                <div className="bg-white rounded-xl p-3.5 border border-emerald-100 shadow-2xs">
                  <span className="text-[10px] font-bold text-emerald-700 uppercase block">Basic Rate</span>
                  <div className="text-lg font-black text-emerald-600 mt-1">
                    ₹{viewItem.type === "BUY"
                      ? viewItem.row.buy_basic_rate || 0
                      : viewItem.row.sell_basic_rate || 0}
                  </div>
                </div>
                <div className="bg-white rounded-xl p-3.5 border border-amber-100 shadow-2xs">
                  <span className="text-[10px] font-bold text-amber-700 uppercase block">
                    {viewItem.type === "BUY" ? "Balance Qty" : "Freight Rate"}
                  </span>
                  <div className="text-lg font-black text-amber-600 mt-1">
                    {viewItem.type === "BUY"
                      ? `${viewItem.row.balance_qty ?? 0} MT`
                      : `₹${viewItem.row.freight_rate || 0}`}
                  </div>
                </div>
              </div>

              {/* Detail Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {[
                  { label: "From", val: viewItem.row.from_party },
                  { label: "Order Date", val: fmtDateDDMMYY(viewItem.row.order_date) },
                  { label: "Grade / Mines", val: viewItem.row.grade_mines },
                  { label: "Lifter / Transport", val: viewItem.row.lifter_transport },
                  { label: "Freight", val: viewItem.row.freight },
                  { label: "Freight Rate", val: viewItem.row.freight_rate },
                  { label: "D.O. No.", val: viewItem.row.do_no },
                  { label: "Due Date", val: fmtDateDDMMYY(viewItem.row.due_date) },
                  { label: "Remark", val: viewItem.row.remark },
                ].map((item) => (
                  <div key={item.label} className="bg-white rounded-xl p-3 border border-slate-200/80 shadow-2xs">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">{item.label}</span>
                    <span className="text-xs font-bold text-slate-800 mt-1 block break-words">{item.val || "-"}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-3 bg-white border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setViewItem(null)}
                className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
