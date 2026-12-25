import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { 
  CheckSquare, Banknote, UserRound, HelpCircle, CalendarCheck, Settings2, Wallet,
  Loader2, ArrowRight, FileText, Shield, Calendar, Car, Repeat, Landmark,
  Users, Briefcase, Building2, Activity, Flame, Truck, Route, Fuel,
  FileCheck, TrendingUp, Sparkles, AlertCircle, Clock, CheckCircle2, ChevronRight, ChevronUp, ChevronDown
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import supabase from "../SupabaseClient";
import { 
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend
} from 'recharts';
import { fetchDocumentsFromGoogleSheets, fetchLoansFromGoogleSheets, fetchCarInsuranceFromGoogleSheets } from "../modules/document/utils/googleSheetsService";
import { syncSubscriptions } from "../modules/document/utils/subscriptionSync";

export default function MasterDashboard() {
  const username = localStorage.getItem("user-name") || "Admin";
  
  const [stats, setStats] = useState({
    checklistData: [],
    delegationData: [],
    pettyCashData: [],
    pettyCashTotalCredits: 0,
    pettyCashTotalExpenses: 0,
    hrData: [],
    hrTotalEmployees: 0,
    hrMetrics: {
      employees: [],
      attendance: [],
      leaves: [],
      payroll: []
    },
    helpSlipData: [],
    helpSlipTotal: 0,
    dailySchedulerData: [],
    dailyTotalTasks: 0,
    dailyCompletionRate: 0,
    dailyTasksNotDone: 0,
    uniqueNames: 0,
    uniqueRoles: 0,
    uniqueDepts: 0,
    activeStatusCount: 0,
    docTotal: 0,
    subTotal: 0,
    loanTotal: 0,
    carTotal: 0,
    reminderCount: 0,
    vehicleReportCount: 0,
    docStatsLoading: true,
    loading: true
  });

  const [coalStats, setCoalStats] = useState({
    soValid: 0,
    soExpired: 0,
    paValid: 0,
    paExpired: 0,
    seclQty: 0,
    seclBid: 0,
    doMasterCount: 0,
    doMasterQty: 0,
    doAllotCount: 0,
    doAllotQty: 0,
    truckTotalCount: 0,
    truckPendingCount: 0,
    truckDoneCount: 0,
    truckDispatchedQty: 0,
    distData: [],
    loading: true
  });

  const [transportStats, setTransportStats] = useState({
    totalTrips: 0,
    activeTrucks: 0,
    totalFreight: 0,
    totalAdvance: 0,
    totalBalance: 0,
    totalDiesel: 0,
    chartData: [],
    loading: true
  });

  const [rentMonth, setRentMonth] = useState(() => new Date().toLocaleString('default', { month: 'long' }));
  const [rentStats, setRentStats] = useState({
    total: 0,
    pending: 0,
    onTime: 0,
    done: 0,
    delay: 0,
    loading: true
  });

  // Live real-time Clock & Month Date state
  const [currentTime, setCurrentTime] = useState(new Date());
  const [expandedModules, setExpandedModules] = useState({
    transport: true,
    coal: true,
  });
  const toggleModuleSteps = (key) =>
    setExpandedModules((prev) => ({ ...prev, [key]: !prev[key] }));

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const COLORS = {
    blue: ['#3b82f6', '#93c5fd', '#bfdbfe'],
    emerald: ['#10b981', '#6ee7b7', '#a7f3d0'],
    teal: ['#14b8a6', '#5eead4', '#99f6e4'],
    orange: ['#f97316', '#fdba74', '#fed7aa'],
    rose: ['#f43f5e', '#fda4af', '#fecdd3'],
  };

  useEffect(() => {
    const fetchStats = async () => {
      try {
        // 1. Tasks (Checklist & Delegation)
        const [{ data: checklistRawData }, { data: delegationRawData }] = await Promise.all([
          supabase.from('checklist').select('status, submission_date, planned_date'),
          supabase.from('delegation').select('status, submission_date, planned_date')
        ]);
        
        const processTaskData = (tasks) => {
          let analyzed = 0;
          let done = 0;
          let dueToday = 0;
          let overdue = 0;
          
          const todayStr = new Date().toISOString().split('T')[0];
          
          (tasks || []).forEach(task => {
            const statusLower = (task.status || "").toLowerCase();
            const isCompleted = (task.submission_date !== null) || 
                                (statusLower === 'yes') || 
                                (statusLower.includes('done')) || 
                                (statusLower.includes('completed'));
                                
            const pDateStr = task.planned_date ? task.planned_date.split('T')[0] : null;
            
            if (pDateStr && pDateStr <= todayStr) {
              analyzed++;
              if (isCompleted) {
                done++;
              } else if (pDateStr === todayStr) {
                dueToday++;
              } else if (pDateStr < todayStr) {
                overdue++;
              }
            }
          });
          
          return [
            { name: 'Analyzed', value: analyzed, fill: '#3b82f6' },
            { name: 'Done', value: done, fill: '#10b981' },
            { name: 'Due Today', value: dueToday, fill: '#f59e0b' },
            { name: 'Overdue', value: overdue, fill: '#ef4444' }
          ];
        };

        const checklistChart = processTaskData(checklistRawData);
        const delegationChart = processTaskData(delegationRawData);

        // 2. HR & Global Settings Stats
        const { data: usersData, error: usersError } = await supabase.from('users').select('*');
        if (usersError) console.error("Error fetching users:", usersError);
        const users = usersData || [];
        
        const totalEmployees = users.length;
        const activeEmployees = users.filter(user => String(user.status || user.Status || 'active').toLowerCase() === 'active').length;

        const today = new Date();
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
        const currentMonthYear = `${monthNames[today.getMonth()]} ${today.getFullYear()}`;
        const currentDayKey = `day_${today.getDate()}`;

        const [{ data: attendanceRows, error: attendanceError }, { data: leaveRows, error: leaveError }, { data: payrollRows, error: payrollError }] = await Promise.all([
          supabase.from('monthly_attendance').select(currentDayKey).eq('month_year', currentMonthYear),
          supabase.from('leave_requests').select('status'),
          supabase.from('processed_payroll').select('month_year, net')
        ]);

        if (attendanceError) console.error('Error fetching attendance summary:', attendanceError);
        if (leaveError) console.error('Error fetching leave summary:', leaveError);
        if (payrollError) console.error('Error fetching payroll summary:', payrollError);

        const attendancePresent = (attendanceRows || []).filter(row => ['P', 'HD'].includes(row[currentDayKey])).length;
        const attendanceExplicitAbsent = (attendanceRows || []).filter(row => row[currentDayKey] === 'A').length;
        // Total absent includes employees explicitly marked 'A', or if absent is not explicitly marked yet, other remaining active employees
        const attendanceAbsent = attendanceExplicitAbsent > 0 
          ? attendanceExplicitAbsent 
          : Math.max(totalEmployees - attendancePresent, 0);
        const attendanceOther = Math.max(totalEmployees - attendancePresent - attendanceAbsent, 0);
        const pendingLeaves = (leaveRows || []).filter(row => ['pending', 'requested'].includes(String(row.status || '').trim().toLowerCase())).length;
        const approvedLeaves = (leaveRows || []).filter(row => String(row.status || '').trim().toLowerCase() === 'approved').length;
        const processedPayroll = (payrollRows || []).filter(row => row.month_year).length;

        const hrMetrics = {
          employees: [
            { name: 'Active', value: activeEmployees },
            { name: 'Other', value: Math.max(totalEmployees - activeEmployees, 0) }
          ],
          attendance: [
            { name: 'Present', value: attendancePresent },
            { name: 'Absent', value: attendanceAbsent },
            { name: 'Other', value: attendanceOther }
          ],
          leaves: [
            { name: 'Pending', value: pendingLeaves },
            { name: 'Approved', value: approvedLeaves },
            { name: 'Other', value: Math.max((leaveRows || []).length - pendingLeaves - approvedLeaves, 0) }
          ],
          payroll: [
            { name: 'Processed', value: processedPayroll },
            { name: 'Remaining', value: Math.max(totalEmployees - processedPayroll, 0) }
          ]
        };

        const uniqueNames = new Set(users.map(u => u.user_name || u.username || u.name).filter(Boolean)).size;
        const uniqueRoles = new Set(users.map(u => u.Designation || u.designation || u.role).filter(Boolean)).size;
        const uniqueDepts = new Set(users.map(u => u.department || u.Department).filter(Boolean)).size;
        const activeStatusCount = users.filter(u => {
          const s = u.status || u.Status || '';
          return s.toLowerCase() === 'active';
        }).length;
        const departmentCounts = {};
        
        users.forEach(u => {
          const dept = u.department || 'Unassigned';
          departmentCounts[dept] = (departmentCounts[dept] || 0) + 1;
        });
        
        const hrChart = Object.entries(departmentCounts).map(([name, value]) => ({
          name, value
        }));

        // 3. Petty Cash
        const { data: pcCredits } = await supabase.from('petty_cash_addcash_credits').select('amount');
        const { data: pcExpenses } = await supabase.from('petty_cash_expenses').select('amount').eq('status', 'APPROVED');
        const totalCredits = (pcCredits || []).reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
        const totalExpenses = (pcExpenses || []).reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
        
        const pcChart = [
          { name: 'Financials', Credits: totalCredits, Expenses: totalExpenses }
        ];

        // 4. Help Slips
        const { data: slipsData } = await supabase.from('help_slips').select('*');
        const slips = slipsData || [];
        const resolvedSlips = slips.filter(s => s.admin_reply || s.adminReply).length;
        const pendingSlips = slips.length - resolvedSlips;

        const helpSlipChart = [
          { name: 'Resolved', value: resolvedSlips },
          { name: 'Pending', value: pendingSlips }
        ];

        // 5. Daily Scheduler
        let dailyTasks = [];
        let from = 0;
        const step = 1000;
        let hasMore = true;
        while (hasMore) {
          const { data: chunk, error } = await supabase.from('tasks').select('date, status').range(from, from + step - 1);
          if (error) {
            console.error("Error fetching daily tasks:", error);
            break;
          }
          if (chunk && chunk.length > 0) {
            dailyTasks = [...dailyTasks, ...chunk];
            if (chunk.length < step) {
              hasMore = false;
            } else {
              from += step;
            }
          } else {
            hasMore = false;
          }
        }
        
        let dailyTotalTasks = dailyTasks.length;
        let dailyCompletedTasks = 0;

        const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const dayWiseData = {
          Mon: { name: 'Mon', Scheduled: 0, Completed: 0 },
          Tue: { name: 'Tue', Scheduled: 0, Completed: 0 },
          Wed: { name: 'Wed', Scheduled: 0, Completed: 0 },
          Thu: { name: 'Thu', Scheduled: 0, Completed: 0 },
          Fri: { name: 'Fri', Scheduled: 0, Completed: 0 },
          Sat: { name: 'Sat', Scheduled: 0, Completed: 0 },
          Sun: { name: 'Sun', Scheduled: 0, Completed: 0 },
        };

        dailyTasks.forEach(t => {
          const statusLower = (t.status || "").toLowerCase();
          const isComp = statusLower === 'completed' || statusLower === 'done';
          if (isComp) {
            dailyCompletedTasks += 1;
          }

          if (t.date) {
            const d = new Date(t.date);
            if (!isNaN(d.getTime())) {
              const dayName = daysOfWeek[d.getDay()];
              dayWiseData[dayName].Scheduled += 1;
              if (isComp) {
                dayWiseData[dayName].Completed += 1;
              }
            }
          }
        });
        
        const dailySchedulerChart = Object.values(dayWiseData);
        const dailyCompletionRate = dailyTotalTasks > 0 ? Math.round((dailyCompletedTasks / dailyTotalTasks) * 100) : 0;
        const dailyTasksNotDone = dailyTotalTasks - dailyCompletedTasks;

        setStats(prev => ({
          ...prev,
          checklistData: checklistChart,
          delegationData: delegationChart,
          pettyCashData: pcChart,
          pettyCashTotalCredits: totalCredits,
          pettyCashTotalExpenses: totalExpenses,
          hrData: hrChart,
          hrTotalEmployees: totalEmployees,
          hrMetrics,
          helpSlipData: helpSlipChart,
          helpSlipTotal: slips.length,
          dailySchedulerData: dailySchedulerChart,
          dailyTotalTasks,
          dailyCompletionRate,
          dailyTasksNotDone,
          uniqueNames,
          uniqueRoles,
          uniqueDepts,
          activeStatusCount,
          loading: false
        }));
      } catch (error) {
        console.error("Error fetching master stats:", error);
        setStats(prev => ({ ...prev, loading: false }));
      }
    };

    fetchStats();
  }, []);

  // Fetch Rent Stats separately based on selected month
  useEffect(() => {
    const fetchRentStats = async () => {
      try {
        setRentStats(prev => ({ ...prev, loading: true }));
        
        const { data: rentMasterRecords } = await supabase.from('rent_master').select('id');
        const rentTotalTenant = rentMasterRecords ? rentMasterRecords.length : 0;
        
        const { data: monthlyTrackerData } = await supabase.from('rent_monthly_tracker').select('*').eq('month', rentMonth);
        
        let rPending = 0, rOnTime = 0, rDone = 0, rDelay = 0;
        
        const getRentStatus = (record) => {
          if (record.status === 'Done' || record.status === 'Received') {
            if (record.received_date && record.due_date_end && 
                record.received_date <= record.due_date_end) {
              return 'On Time';
            }
            return 'Received';
          }
          const today = new Date().toISOString().split('T')[0];
          if (record.due_date_end && today > record.due_date_end) return 'Delay';
          return 'Pending';
        };

        (monthlyTrackerData || []).forEach(r => {
          const s = getRentStatus(r);
          if (s === 'Pending') rPending++;
          else if (s === 'On Time') rOnTime++;
          else if (s === 'Received') rDone++;
          else if (s === 'Delay') rDelay++;
        });

        setRentStats({
          total: rentTotalTenant,
          pending: rPending + rDelay,
          onTime: rOnTime,
          done: rDone + rOnTime,
          delay: rDelay,
          loading: false
        });
      } catch (error) {
        console.error("Error fetching rent stats:", error);
        setRentStats(prev => ({ ...prev, loading: false }));
      }
    };
    
    fetchRentStats();
  }, [rentMonth]);

  // Fetch Document Module Stats Independently
  useEffect(() => {
    const fetchDocStats = async () => {
      try {
        setStats(prev => ({ ...prev, docStatsLoading: true }));
        const [docs, loans, subs, carDocs] = await Promise.all([
          fetchDocumentsFromGoogleSheets().catch(() => []),
          fetchLoansFromGoogleSheets().catch(() => []),
          syncSubscriptions().catch(() => []),
          fetchCarInsuranceFromGoogleSheets().catch(() => [])
        ]);
        
        let reminderCount = 0;
        let vehicleReportCount = 0;
        const GOOGLE_SCRIPT_URL = import.meta.env.VITE_GOOGLE_SCRIPT_URL || "";
        
        if (GOOGLE_SCRIPT_URL) {
          try {
            const resRem = await fetch(`${GOOGLE_SCRIPT_URL}?sheet=Reminder Calender&_t=${Date.now()}`);
            const jsonRem = await resRem.json();
            if (jsonRem.success && jsonRem.data) reminderCount = Math.max(0, jsonRem.data.length - 1);
          } catch (e) { console.error("Error fetching reminders", e); }
          
          try {
            const resVeh = await fetch(`${GOOGLE_SCRIPT_URL}?sheet=VEHICLE&_t=${Date.now()}`);
            const jsonVeh = await resVeh.json();
            if (jsonVeh.success && jsonVeh.data) vehicleReportCount = Math.max(0, jsonVeh.data.length - 1);
          } catch (e) { console.error("Error fetching vehicle reports", e); }
        }
        
        const docTotal = docs.filter(doc => doc.sn && doc.sn.trim().length > 0).length;
        const subTotal = subs.filter(sub => sub.sn && sub.sn.trim().length > 0).length;
        
        setStats(prev => ({
          ...prev,
          docTotal,
          subTotal,
          loanTotal: loans.length,
          carTotal: carDocs.length,
          reminderCount,
          vehicleReportCount,
          docStatsLoading: false
        }));
      } catch (error) {
        console.error("Error fetching document stats:", error);
        setStats(prev => ({ ...prev, docStatsLoading: false }));
      }
    };
    fetchDocStats();
  }, []);

  // Fetch Coal System Stats
  useEffect(() => {
    const fetchCoalStats = async () => {
      try {
        setCoalStats(prev => ({ ...prev, loading: true }));
        const [
          { data: salesOrders },
          { data: paymentAdvices },
          { data: seclIntimations },
          { count: invoicesCount },
          { data: doMasters },
          { data: doAllotments },
          { data: truckEntries }
        ] = await Promise.all([
          supabase.from('sales_orders').select('sales_order_valid_to'),
          supabase.from('secl_payment_advices').select('due_date'),
          supabase.from('secl_intimation_format_1').select('quantity_allotted, winning_bid_price_rs_mt'),
          supabase.from('invoices').select('id', { count: 'exact', head: true }),
          supabase.from('dispatch_do_master').select('id, total_do_qty'),
          supabase.from('dispatch_do_allotment').select('id, order_qty'),
          supabase.from('dispatch_truck_entries').select('id, net_qty, is_done')
        ]);

        const safeArr = (arr) => Array.isArray(arr) ? arr : [];
        const so = safeArr(salesOrders);
        const pa = safeArr(paymentAdvices);
        const secl = safeArr(seclIntimations);
        const invCount = invoicesCount || 0;
        const doM = safeArr(doMasters);
        const doA = safeArr(doAllotments);
        const trk = safeArr(truckEntries);

        const doMasterCount = doM.length;
        const doMasterQty = doM.reduce((s, d) => s + (Number(d.total_do_qty) || 0), 0);
        const doAllotCount = doA.length;
        const doAllotQty = doA.reduce((s, a) => s + (Number(a.order_qty) || 0), 0);
        const truckTotalCount = trk.length;
        const truckPendingCount = trk.filter(t => !t.is_done).length;
        const truckDoneCount = trk.filter(t => !!t.is_done).length;
        const truckDispatchedQty = trk.reduce((s, t) => s + (Number(t.net_qty) || 0), 0);

        let soExpired = 0;
        let soValid = 0;
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        so.forEach(s => {
          if (!s.sales_order_valid_to || s.sales_order_valid_to === "-" || s.sales_order_valid_to === "Not Found") {
            soValid++;
          } else {
            const validTo = new Date(s.sales_order_valid_to);
            if (isNaN(validTo)) {
              soValid++;
            } else {
              validTo.setHours(0, 0, 0, 0);
              const diffTime = validTo - today;
              const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
              if (diffDays < 0) soExpired++;
              else soValid++;
            }
          }
        });

        let seclQty = 0;
        let seclBid = 0;
        secl.forEach(s => {
          seclQty += Number(s.quantity_allotted) || 0;
          seclBid += Number(s.winning_bid_price_rs_mt) || 0;
        });

        let paExpired = 0;
        let paValid = 0;
        pa.forEach(p => {
          if (!p.due_date || p.due_date === "-" || p.due_date === "Not Found") {
            paValid++;
          } else {
            const validTo = new Date(p.due_date);
            if (isNaN(validTo)) {
              paValid++;
            } else {
              validTo.setHours(0, 0, 0, 0);
              const diffTime = validTo - today;
              const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
              if (diffDays < 0) paExpired++;
              else paValid++;
            }
          }
        });

        let distData = [
          { name: "Valid Sales Orders", value: soValid },
          { name: "Expired Sales Orders", value: soExpired },
          { name: "Valid Payment Advices", value: paValid },
          { name: "Expired Payment Advices", value: paExpired },
          { name: "SECL Extractions", value: secl.length },
          { name: "Invoices", value: invCount }
        ].filter(d => d.value > 0);

        if (distData.length === 0) {
          distData = [{ name: "No Data", value: 1 }];
        }

        setCoalStats({
          soValid,
          soExpired,
          paValid,
          paExpired,
          doMasterCount,
          doMasterQty,
          doAllotCount,
          doAllotQty,
          truckTotalCount,
          truckPendingCount,
          truckDoneCount,
          truckDispatchedQty,
          seclQty,
          seclBid,
          distData,
          loading: false
        });
      } catch (error) {
        console.error("Error fetching coal stats:", error);
        setCoalStats(prev => ({ ...prev, loading: false }));
      }
    };
    fetchCoalStats();
  }, []);

  // Fetch Transport System Stats (NEW MODULE)
  useEffect(() => {
    const fetchTransportStats = async () => {
      try {
        setTransportStats(prev => ({ ...prev, loading: true }));
        const { data: trucks, error } = await supabase
          .from('truck_reports')
          .select('vehicle_no, total_freight, advance, vehicle_balance, diesel');
        
        if (error) throw error;
        const list = trucks || [];
        const totalTrips = list.length;
        const uniqueTrucks = new Set(list.map(t => t.vehicle_no).filter(Boolean));
        const activeTrucks = uniqueTrucks.size;
        const totalFreight = list.reduce((s, t) => s + (Number(t.total_freight) || 0), 0);
        const totalAdvance = list.reduce((s, t) => s + (Number(t.advance) || 0), 0);
        const totalBalance = list.reduce((s, t) => s + (Number(t.vehicle_balance) || 0), 0);
        const totalDiesel = list.reduce((s, t) => s + (Number(t.diesel) || parseFloat(String(t.diesel || '').replace(/[^0-9.]/g, '')) || 0), 0);

        const chartData = [
          { name: 'Advance', value: totalAdvance, fill: '#f59e0b' },
          { name: 'Balance', value: totalBalance, fill: '#10b981' }
        ];

        setTransportStats({
          totalTrips,
          activeTrucks,
          totalFreight,
          totalAdvance,
          totalBalance,
          totalDiesel,
          chartData,
          loading: false
        });
      } catch (err) {
        console.error("Error fetching transport stats:", err);
        setTransportStats(prev => ({ ...prev, loading: false }));
      }
    };
    fetchTransportStats();
  }, []);

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white/95 backdrop-blur border border-slate-200 p-2.5 rounded-xl shadow-xl text-xs font-semibold">
          {payload.map((entry, index) => (
            <p key={index} style={{ color: entry.color || entry.fill }} className="font-bold">
              {entry.name}: {entry.value?.toLocaleString('en-IN')}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <AdminLayout noPadding={true}>
      <div className="w-full px-2.5 sm:px-4 lg:px-6 py-2.5 sm:py-3.5 space-y-3.5 sm:space-y-5 lg:space-y-6 animate-in fade-in duration-300">
        
        {/* ═══════════════════════════════════════════════════════════
            ENTERPRISE BRAND HERO BANNER - RED THEME
        ═══════════════════════════════════════════════════════════ */}
        <div className="bg-gradient-to-r from-red-600 via-rose-700 to-red-800 rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-8 text-white shadow-xl relative overflow-hidden flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6 border border-red-500/30">
          {/* Subtle Ambient Backdrops */}
          <div className="absolute top-0 right-0 w-80 h-80 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none"></div>
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-black/15 rounded-full blur-2xl translate-y-1/2 -translate-x-1/4 pointer-events-none"></div>
          
          <div className="relative z-10 space-y-1.5 sm:space-y-2">
            <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-xs font-black uppercase tracking-wider sm:tracking-widest text-red-100 shadow-2xs">
              <Sparkles className="h-3.5 w-3.5 text-amber-300 shrink-0" />
              <span>Jay Bhole Master Intelligence Hub</span>
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-white">
              Welcome, <span className="text-white drop-shadow-xs">{username}</span>!
            </h1>
            <p className="text-red-100/90 text-sm sm:text-base max-w-2xl font-medium leading-relaxed">
              Unified command center & real-time monitoring across all 12 operational enterprise modules.
            </p>
          </div>

          <div className="relative z-10 grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-3 w-full lg:w-auto">
            {/* Live Clock & Month / Date Widget */}
            <div className="bg-white/15 backdrop-blur-md border border-white/20 rounded-xl sm:rounded-2xl px-5 sm:px-6 py-2.5 text-center shadow-lg min-w-[200px] sm:min-w-[230px] flex flex-col justify-center">
              <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-red-100 uppercase tracking-wider">
                <Calendar className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                <span className="whitespace-nowrap">
                  {currentTime.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
                </span>
              </div>
              <div className="flex items-center justify-center gap-2 my-0.5">
                <Clock className="h-4 w-4 text-emerald-300 animate-pulse shrink-0" />
                <span className="text-lg sm:text-xl font-black text-white tracking-wider tabular-nums whitespace-nowrap">
                  {currentTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })}
                </span>
              </div>
              <div className="text-[10.5px] font-semibold text-red-100/80 leading-none">
                {currentTime.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
              </div>
            </div>

            <div className="bg-white/15 backdrop-blur-md border border-white/20 rounded-xl sm:rounded-2xl px-4 sm:px-5 py-3 text-center shadow-lg">
              <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-red-100 uppercase tracking-wider mb-0.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                Company Status
              </div>
              <div className="text-base sm:text-lg md:text-xl font-black text-white truncate">All Systems Go</div>
            </div>

            <div className="bg-white/15 backdrop-blur-md border border-white/20 rounded-xl sm:rounded-2xl px-4 sm:px-5 py-3 text-center shadow-lg">
              <div className="text-xs font-bold text-red-100 uppercase tracking-wider mb-0.5">
                Active Modules
              </div>
              <div className="text-base sm:text-lg md:text-xl font-black text-white truncate">12 Integrated</div>
            </div>
          </div>
        </div>

        {/* ═══════════════════════════════════════════════════════════
            EXECUTIVE QUICK KPI BAR - RESPONSIVE GRID
        ═══════════════════════════════════════════════════════════ */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-2.5">
          
          {/* 1. HR Active Employees */}
          <div className="bg-white rounded-xl p-3 border border-slate-200/80 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between group min-w-0">
            <div className="flex items-center justify-between mb-1 gap-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 truncate" title="HR Workforce">
                Workforce
              </span>
              <div className="p-1 rounded-lg shrink-0 bg-orange-50 text-orange-600">
                <UserRound className="h-4 w-4" />
              </div>
            </div>
            <div className="text-lg sm:text-xl font-black text-slate-800 tracking-tight leading-tight group-hover:text-red-600 transition-colors truncate">
              {stats.hrTotalEmployees || 0}
            </div>
            <div className="text-xs text-emerald-600 mt-0.5 font-bold truncate">
              {stats.activeStatusCount || 0} Active Staff
            </div>
          </div>

          {/* 2. Active Fleet Trucks */}
          <div className="bg-white rounded-xl p-3 border border-slate-200/80 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between group min-w-0">
            <div className="flex items-center justify-between mb-1 gap-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 truncate" title="Active Trucks">
                Active Trucks
              </span>
              <div className="p-1 rounded-lg shrink-0 bg-blue-50 text-blue-600">
                <Truck className="h-4 w-4" />
              </div>
            </div>
            <div className="text-lg sm:text-xl font-black text-blue-700 tracking-tight leading-tight group-hover:text-red-600 transition-colors truncate">
              {transportStats.activeTrucks || 0}
            </div>
            <div className="text-xs text-slate-500 mt-0.5 font-semibold truncate">
              {transportStats.totalTrips || 0} Total Trips
            </div>
          </div>

          {/* 3. Coal Orders Valid */}
          <div className="bg-white rounded-xl p-3 border border-slate-200/80 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between group min-w-0">
            <div className="flex items-center justify-between mb-1 gap-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 truncate" title="Coal Orders">
                Active Coal DO
              </span>
              <div className="p-1 rounded-lg shrink-0 bg-red-50 text-red-600">
                <Flame className="h-4 w-4" />
              </div>
            </div>
            <div className="text-lg sm:text-xl font-black text-red-600 tracking-tight leading-tight group-hover:text-red-700 transition-colors truncate">
              {coalStats.soValid || 0}
            </div>
            <div className="text-xs text-slate-500 mt-0.5 font-semibold truncate">
              {coalStats.seclQty ? `${coalStats.seclQty.toLocaleString('en-IN')} MT` : 'SECL Extracted'}
            </div>
          </div>

          {/* 4. Rent Collection */}
          <div className="bg-white rounded-xl p-3 border border-slate-200/80 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between group min-w-0">
            <div className="flex items-center justify-between mb-1 gap-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 truncate" title="Rent Status">
                Rent Collected
              </span>
              <div className="p-1 rounded-lg shrink-0 bg-emerald-50 text-emerald-600">
                <Banknote className="h-4 w-4" />
              </div>
            </div>
            <div className="text-lg sm:text-xl font-black text-emerald-700 tracking-tight leading-tight group-hover:text-red-600 transition-colors truncate">
              {rentStats.done || 0} / {rentStats.total || 0}
            </div>
            <div className="text-xs text-amber-600 mt-0.5 font-bold truncate">
              {rentStats.pending || 0} Pending
            </div>
          </div>

          {/* 5. Tasks Completed */}
          <div className="bg-white rounded-xl p-3 border border-slate-200/80 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between group min-w-0">
            <div className="flex items-center justify-between mb-1 gap-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 truncate" title="Scheduler Rate">
                Scheduler Rate
              </span>
              <div className="p-1 rounded-lg shrink-0 bg-violet-50 text-violet-600">
                <CalendarCheck className="h-4 w-4" />
              </div>
            </div>
            <div className="text-lg sm:text-xl font-black text-violet-700 tracking-tight leading-tight group-hover:text-red-600 transition-colors truncate">
              {stats.dailyCompletionRate || 0}%
            </div>
            <div className="text-xs text-slate-500 mt-0.5 font-semibold truncate">
              {stats.dailyTotalTasks || 0} Total Tasks
            </div>
          </div>

          {/* 6. Petty Cash Credits */}
          <div className="bg-white rounded-xl p-3 border border-slate-200/80 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between group min-w-0">
            <div className="flex items-center justify-between mb-1 gap-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 truncate" title="Petty Cash Balance">
                Petty Cash
              </span>
              <div className="p-1 rounded-lg shrink-0 bg-teal-50 text-teal-600">
                <Wallet className="h-4 w-4" />
              </div>
            </div>
            <div className="text-lg sm:text-xl font-black text-teal-700 tracking-tight leading-tight group-hover:text-red-600 transition-colors truncate">
              ₹ {((stats.pettyCashTotalCredits || 0) - (stats.pettyCashTotalExpenses || 0)).toLocaleString('en-IN')}
            </div>
            <div className="text-xs text-slate-500 mt-0.5 font-semibold truncate">
              Net Available
            </div>
          </div>

        </div>

        {/* ═══════════════════════════════════════════════════════════
            MODULE-WISE & PAGE-WISE WORKFLOW ANALYTICS (ALL MODULES)
        ═══════════════════════════════════════════════════════════ */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start w-full">
          {/* Left Sticky Profile Card */}
          <div className="xl:col-span-3 xl:sticky xl:top-6 my-6 bg-white rounded-2xl p-5 shadow-xs border border-slate-200/80 flex flex-col items-center text-center space-y-3.5">
            <div className="relative">
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[#e7000b] to-[#8f0009] text-white flex items-center justify-center text-3xl font-black shadow-md ring-4 ring-red-50">
                {(username || "A").charAt(0).toUpperCase()}
              </div>
              <span className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-emerald-500 border-2 border-white flex items-center justify-center text-white shadow-xs">
                <CheckCircle2 size={15} />
              </span>
            </div>

            <div>
              <h2 className="text-xl font-black text-slate-900">{username}</h2>
              <p className="text-xs font-semibold text-slate-500 mt-0.5 uppercase tracking-wider">
                {localStorage.getItem("user-role") || "Super Admin"}
              </p>
              <span className="inline-flex items-center gap-1.5 mt-2.5 px-3 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-blue-600 border border-blue-100">
                <Sparkles size={12} /> ACTIVE
              </span>
            </div>

            <div className="w-full space-y-2.5 text-left">
              <div className="bg-slate-50/90 border border-slate-200/70 rounded-xl p-3 flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <FileText size={15} />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">EMAIL ADDRESS</span>
                  <span className="text-xs font-bold text-slate-800 truncate block">
                    {localStorage.getItem("user-email") || "admin@jaibhole.in"}
                  </span>
                </div>
              </div>

              <div className="bg-slate-50/90 border border-slate-200/70 rounded-xl p-3 flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <UserRound size={15} />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">CONTACT / ID</span>
                  <span className="text-xs font-bold text-slate-800 truncate block">
                    {localStorage.getItem("user-phone") || "Jay Bhole Enterprise"}
                  </span>
                </div>
              </div>
            </div>

            <div className="w-full divide-y divide-slate-100 text-xs border-t border-slate-100 pt-2">
              <div className="py-2 flex items-center justify-between">
                <span className="text-slate-400 font-medium">Department</span>
                <span className="font-bold text-slate-800">{localStorage.getItem("user-dept") || "Management"}</span>
              </div>
              <div className="py-2 flex items-center justify-between">
                <span className="text-slate-400 font-medium">Clearance</span>
                <span className="font-bold text-slate-800">{localStorage.getItem("user-role") || "Super Admin"}</span>
              </div>
              <div className="py-2 flex items-center justify-between">
                <span className="text-slate-400 font-medium">Active Modules</span>
                <span className="font-bold text-emerald-600">17 Integrated</span>
              </div>
            </div>

            <div className="w-full bg-blue-50/70 border border-blue-100 rounded-xl p-3.5 text-left">
              <span className="text-[10px] font-extrabold text-blue-700 uppercase tracking-wider block">PERMISSIONED SYSTEM LOGIC</span>
              <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                Unrestricted Super Administrator authority across all enterprise modules.
              </p>
            </div>
          </div>

          {/* Right Modules Analytics Column */}
          <div className="xl:col-span-9 space-y-6 w-full">
          {(() => {
            const pct = (num, den) => (den > 0 ? Math.min(100, Math.round((num / den) * 100)) : 0);
            const clTotal = stats.checklistData.reduce((s, d) => s + (d.value || 0), 0);
            const clDone = stats.checklistData.find((d) => d.name === "Done")?.value || 0;
            const clToday = stats.checklistData.find((d) => d.name === "Due Today")?.value || 0;
            const clOverdue = stats.checklistData.find((d) => d.name === "Overdue")?.value || 0;
            const clPending = Math.max(0, clTotal - clDone);

            const dlTotal = stats.delegationData.reduce((s, d) => s + (d.value || 0), 0);
            const dlDone = stats.delegationData.find((d) => d.name === "Done")?.value || 0;
            const dlToday = stats.delegationData.find((d) => d.name === "Due Today")?.value || 0;
            const dlOverdue = stats.delegationData.find((d) => d.name === "Overdue")?.value || 0;
            const dlPending = Math.max(0, dlTotal - dlDone);

            const hsTotal = stats.helpSlipTotal || 0;
            const hsDone = stats.helpSlipData.find((d) => d.name === "Resolved")?.value || 0;
            const hsPending = stats.helpSlipData.find((d) => d.name === "Pending")?.value || 0;

            const dsTotal = stats.dailyTotalTasks || 0;
            const dsPending = stats.dailyTasksNotDone || 0;
            const dsDone = Math.max(0, dsTotal - dsPending);

            const modules = [
              {
                key: "checklist",
                title: "Checklist & Delegation",
                subtitle: "Daily Operational Checklist & Delegated Tasks",
                icon: CheckSquare,
                iconBg: "bg-indigo-600 text-white",
                launchTo: "/dashboard/assign-task",
                launchLabel: "Launch Checklist & Delegation",
                total: clTotal + dlTotal,
                pending: clPending + dlPending,
                today: clToday + dlToday,
                overdue: clOverdue + dlOverdue,
                donePct: pct(clDone + dlDone, clTotal + dlTotal),
                onTimePct: pct(clDone + dlDone, Math.max(1, clTotal + dlTotal - clOverdue - dlOverdue)),
                steps: [
                  { name: "Checklist Tasks", to: "/dashboard/assign-task", total: clTotal, pending: clPending, today: clToday, overdue: clOverdue, donePct: pct(clDone, clTotal), onTimePct: pct(clDone, Math.max(1, clTotal - clOverdue)) },
                  { name: "Delegation Tasks", to: "/dashboard/delegation", total: dlTotal, pending: dlPending, today: dlToday, overdue: dlOverdue, donePct: pct(dlDone, dlTotal), onTimePct: pct(dlDone, Math.max(1, dlTotal - dlOverdue)) },
                ],
              },
              {
                key: "rent",
                title: "Rent Management Tracker",
                subtitle: `${rentMonth} Rent Collection & Property Tracking`,
                icon: Building2,
                iconBg: "bg-emerald-600 text-white",
                launchTo: "/dashboard/rent-tracker/dashboard",
                launchLabel: "Launch Rent Management",
                total: rentStats.total,
                pending: rentStats.pending,
                today: rentStats.onTime,
                overdue: rentStats.delay,
                donePct: pct(rentStats.done, rentStats.total),
                onTimePct: pct(rentStats.onTime, rentStats.total),
                steps: [
                  { name: "Rent Dashboard", to: "/dashboard/rent-tracker/dashboard", total: rentStats.total, pending: rentStats.pending, today: rentStats.onTime, overdue: rentStats.delay, donePct: pct(rentStats.done, rentStats.total), onTimePct: pct(rentStats.onTime, rentStats.total) },
                  { name: "Rent Master", to: "/dashboard/rent-tracker/master", total: rentStats.total, pending: 0, today: rentStats.total, overdue: 0, donePct: 100, onTimePct: 100 },
                  { name: "Monthly Tracker", to: "/dashboard/rent-tracker/monthly", total: rentStats.total, pending: rentStats.pending, today: rentStats.done, overdue: rentStats.delay, donePct: pct(rentStats.done, rentStats.total), onTimePct: pct(rentStats.onTime, rentStats.total) },
                ],
              },
              {
                key: "document",
                title: "Document & Substruction",
                subtitle: "Legal, Insurance, Loans & Subscription Tracking",
                icon: FileText,
                iconBg: "bg-sky-600 text-white",
                launchTo: "/document/dashboard",
                launchLabel: "Launch Document & Substruction",
                total: stats.docTotal + stats.subTotal + stats.loanTotal + stats.carTotal,
                pending: stats.reminderCount,
                today: stats.docTotal,
                overdue: stats.reminderCount,
                donePct: pct(stats.docTotal + stats.subTotal, stats.docTotal + stats.subTotal + stats.reminderCount),
                onTimePct: 100,
                steps: [
                  { name: "Documents", to: "/document/dashboard", total: stats.docTotal, pending: stats.reminderCount, today: stats.docTotal, overdue: stats.reminderCount, donePct: pct(stats.docTotal, stats.docTotal + stats.reminderCount), onTimePct: 100 },
                  { name: "Subscriptions", to: "/document/subscriptions", total: stats.subTotal, pending: 0, today: stats.subTotal, overdue: 0, donePct: 100, onTimePct: 100 },
                  { name: "Loans & Car Insurance", to: "/document/loans", total: stats.loanTotal + stats.carTotal, pending: 0, today: stats.carTotal, overdue: 0, donePct: 100, onTimePct: 100 },
                ],
              },
              {
                key: "hr",
                title: "HR System",
                subtitle: "Employees, Attendance, Leaves & Payroll",
                icon: Users,
                iconBg: "bg-violet-600 text-white",
                launchTo: "/hr/dashboard",
                launchLabel: "Launch HR System",
                total: stats.hrTotalEmployees,
                pending: 0,
                today: stats.hrTotalEmployees,
                overdue: 0,
                donePct: 100,
                onTimePct: 100,
                steps: [
                  { name: "HR Dashboard", to: "/hr/dashboard", total: stats.hrTotalEmployees, pending: 0, today: stats.hrTotalEmployees, overdue: 0, donePct: 100, onTimePct: 100 },
                  { name: "Employees & Attendance", to: "/hr/employees", total: stats.hrTotalEmployees, pending: 0, today: stats.hrTotalEmployees, overdue: 0, donePct: 100, onTimePct: 100 },
                  { name: "Payroll & Leaves", to: "/hr/payroll", total: stats.hrTotalEmployees, pending: 0, today: stats.hrTotalEmployees, overdue: 0, donePct: 100, onTimePct: 100 },
                ],
              },
              {
                key: "letter",
                title: "Letter",
                subtitle: "Coal Offer Letters & Work Order Forms",
                icon: FileCheck,
                iconBg: "bg-rose-600 text-white",
                launchTo: "/letter/offer-letter",
                launchLabel: "Launch Letter Module",
                total: 4,
                pending: 0,
                today: 4,
                overdue: 0,
                donePct: 100,
                onTimePct: 100,
                steps: [
                  { name: "Coal Offer Letter", to: "/letter/offer-letter", total: 4, pending: 0, today: 4, overdue: 0, donePct: 100, onTimePct: 100 },
                  { name: "Work Order Form", to: "/letter/work-order", total: 4, pending: 0, today: 4, overdue: 0, donePct: 100, onTimePct: 100 },
                ],
              },
              {
                key: "petty_cash",
                title: "Petty Cash",
                subtitle: "Credits, Expenses & Net Available Balance",
                icon: Wallet,
                iconBg: "bg-teal-600 text-white",
                launchTo: "/petty-cash",
                launchLabel: "Launch Petty Cash",
                total: Math.round(stats.pettyCashTotalCredits || 0),
                pending: Math.round(stats.pettyCashTotalExpenses || 0),
                today: Math.round((stats.pettyCashTotalCredits || 0) - (stats.pettyCashTotalExpenses || 0)),
                overdue: 0,
                donePct: pct(stats.pettyCashTotalExpenses, stats.pettyCashTotalCredits || 1),
                onTimePct: 100,
                steps: [
                  { name: "System Flow", to: "/petty-cash/system-flow", total: Math.round(stats.pettyCashTotalCredits || 0), pending: Math.round(stats.pettyCashTotalExpenses || 0), today: Math.round((stats.pettyCashTotalCredits || 0) - (stats.pettyCashTotalExpenses || 0)), overdue: 0, donePct: 100, onTimePct: 100 },
                  { name: "Petty Dashboard", to: "/petty-cash", total: Math.round(stats.pettyCashTotalCredits || 0), pending: Math.round(stats.pettyCashTotalExpenses || 0), today: Math.round((stats.pettyCashTotalCredits || 0) - (stats.pettyCashTotalExpenses || 0)), overdue: 0, donePct: pct(stats.pettyCashTotalExpenses, stats.pettyCashTotalCredits || 1), onTimePct: 100 },
                  { name: "Add Credit", to: "/petty-cash/add-credit", total: Math.round(stats.pettyCashTotalCredits || 0), pending: 0, today: Math.round(stats.pettyCashTotalCredits || 0), overdue: 0, donePct: 100, onTimePct: 100 },
                  { name: "Expenses", to: "/petty-cash/expenses", total: Math.round(stats.pettyCashTotalExpenses || 0), pending: 0, today: Math.round(stats.pettyCashTotalExpenses || 0), overdue: 0, donePct: pct(stats.pettyCashTotalExpenses, stats.pettyCashTotalCredits || 1), onTimePct: 100 },
                  { name: "Ledger", to: "/petty-cash/ledger", total: Math.round(stats.pettyCashTotalCredits || 0), pending: Math.round(stats.pettyCashTotalExpenses || 0), today: Math.round((stats.pettyCashTotalCredits || 0) - (stats.pettyCashTotalExpenses || 0)), overdue: 0, donePct: pct(stats.pettyCashTotalExpenses, stats.pettyCashTotalCredits || 1), onTimePct: 100 },
                  { name: "Summary", to: "/petty-cash/summary", total: Math.round(stats.pettyCashTotalCredits || 0), pending: Math.round(stats.pettyCashTotalExpenses || 0), today: Math.round((stats.pettyCashTotalCredits || 0) - (stats.pettyCashTotalExpenses || 0)), overdue: 0, donePct: pct(stats.pettyCashTotalExpenses, stats.pettyCashTotalCredits || 1), onTimePct: 100 },
                  { name: "Petty Settings", to: "/petty-cash/settings", total: 0, pending: 0, today: 0, overdue: 0, donePct: 100, onTimePct: 100 },
                ],
              },
              {
                key: "help_slip",
                title: "Help Slip",
                subtitle: "Internal Support Requests & Resolution",
                icon: HelpCircle,
                iconBg: "bg-pink-600 text-white",
                launchTo: "/dashboard/help-slip",
                launchLabel: "Launch Help Slip",
                total: hsTotal,
                pending: hsPending,
                today: hsPending,
                overdue: 0,
                donePct: pct(hsDone, hsTotal),
                onTimePct: pct(hsDone, hsTotal),
                steps: [
                  { name: "Help Slip Requests", to: "/dashboard/help-slip", total: hsTotal, pending: hsPending, today: hsPending, overdue: 0, donePct: pct(hsDone, hsTotal), onTimePct: pct(hsDone, hsTotal) },
                ],
              },
              {
                key: "daily_scheduler",
                title: "Daily Scheduler",
                subtitle: "Scheduled Daily Tasks & Completion Rate",
                icon: CalendarCheck,
                iconBg: "bg-amber-600 text-white",
                launchTo: "/daily-scheduler",
                launchLabel: "Launch Daily Scheduler",
                total: dsTotal,
                pending: dsPending,
                today: dsTotal,
                overdue: 0,
                donePct: pct(dsDone, dsTotal),
                onTimePct: stats.dailyCompletionRate || 0,
                steps: [
                  { name: "Daily Tasks", to: "/daily-scheduler", total: dsTotal, pending: dsPending, today: dsTotal, overdue: 0, donePct: pct(dsDone, dsTotal), onTimePct: stats.dailyCompletionRate || 0 },
                ],
              },
              {
                key: "transport",
                title: "Transport Reporting",
                subtitle: "Fleet, Trips, Diesel & Freight Analytics",
                icon: Truck,
                iconBg: "bg-blue-600 text-white",
                launchTo: "/transport-system/dashboard",
                launchLabel: "Launch Transport Reporting",
                total: transportStats.totalTrips,
                pending: transportStats.totalBalance > 0 ? 1 : 0,
                today: transportStats.activeTrucks,
                overdue: 0,
                donePct: pct(transportStats.totalAdvance, transportStats.totalFreight || 1),
                onTimePct: transportStats.activeTrucks > 0 ? 100 : 0,
                steps: [
                  { name: "Trip Reports", to: "/transport-system/truck-reports", total: transportStats.totalTrips, pending: 0, today: transportStats.totalTrips, overdue: 0, donePct: 100, onTimePct: 100 },
                  { name: "Active Fleet", to: "/transport-system/dashboard", total: transportStats.activeTrucks, pending: 0, today: transportStats.activeTrucks, overdue: 0, donePct: 100, onTimePct: 100 },
                  { name: "Freight & Balance", to: "/transport-system/truck-reports", total: Math.round(transportStats.totalFreight), pending: Math.round(transportStats.totalBalance), today: Math.round(transportStats.totalAdvance), overdue: 0, donePct: pct(transportStats.totalAdvance, transportStats.totalFreight || 1), onTimePct: 100 },
                ],
              },
              {
                key: "coal",
                title: "Coal System",
                subtitle: "Auction, DO Master, Allotment, Truck Dispatch & Invoices",
                icon: Flame,
                iconBg: "bg-red-600 text-white",
                launchTo: "/coal-system/dashboard",
                launchLabel: "Launch Coal System",
                total: coalStats.soValid + coalStats.soExpired + coalStats.doMasterCount + coalStats.truckTotalCount,
                pending: coalStats.truckPendingCount + coalStats.paExpired,
                today: coalStats.doMasterCount,
                overdue: coalStats.soExpired,
                donePct: pct(coalStats.truckDoneCount + coalStats.soValid, coalStats.truckTotalCount + coalStats.soValid + coalStats.soExpired),
                onTimePct: pct(coalStats.soValid + coalStats.paValid, coalStats.soValid + coalStats.soExpired + coalStats.paValid + coalStats.paExpired),
                steps: [
                  { name: "Sales Orders", to: "/coal-system/sales-order", total: coalStats.soValid + coalStats.soExpired, pending: coalStats.soExpired, today: coalStats.soValid, overdue: coalStats.soExpired, donePct: pct(coalStats.soValid, coalStats.soValid + coalStats.soExpired), onTimePct: pct(coalStats.soValid, coalStats.soValid + coalStats.soExpired) },
                  { name: "Payment Advices", to: "/coal-system/secl-payment-advice", total: coalStats.paValid + coalStats.paExpired, pending: coalStats.paExpired, today: coalStats.paValid, overdue: coalStats.paExpired, donePct: pct(coalStats.paValid, coalStats.paValid + coalStats.paExpired), onTimePct: pct(coalStats.paValid, coalStats.paValid + coalStats.paExpired) },
                  { name: "DO Master", to: "/coal-system/dispatch", total: coalStats.doMasterCount, pending: 0, today: coalStats.doMasterCount, overdue: 0, donePct: coalStats.doMasterCount > 0 ? 100 : 0, onTimePct: 100 },
                  { name: "DO Allotment", to: "/coal-system/dispatch", total: coalStats.doAllotCount, pending: 0, today: coalStats.doAllotCount, overdue: 0, donePct: coalStats.doAllotCount > 0 ? 100 : 0, onTimePct: 100 },
                  { name: "Truck wise Dispatch", to: "/coal-system/dispatch", total: coalStats.truckTotalCount, pending: coalStats.truckPendingCount, today: coalStats.truckPendingCount, overdue: 0, donePct: pct(coalStats.truckDoneCount, coalStats.truckTotalCount), onTimePct: pct(coalStats.truckDoneCount, coalStats.truckTotalCount) },
                  { name: "SECL Intimation", to: "/coal-system/secl-intimation", total: Math.round(coalStats.seclQty), pending: 0, today: Math.round(coalStats.seclQty), overdue: 0, donePct: coalStats.seclQty > 0 ? 100 : 0, onTimePct: 100 },
                ],
              },
              {
                key: "mis_reports",
                title: "MIS Reports",
                subtitle: "Today Tasks, Pending Tasks, Commitments & KPI/KRA",
                icon: Activity,
                iconBg: "bg-cyan-600 text-white",
                launchTo: "/mis-reports/dashboard",
                launchLabel: "Launch MIS Reports",
                total: dsTotal,
                pending: dsPending,
                today: dsTotal,
                overdue: 0,
                donePct: stats.dailyCompletionRate || 0,
                onTimePct: stats.dailyCompletionRate || 0,
                steps: [
                  { name: "MIS Dashboard", to: "/mis-reports/dashboard", total: dsTotal, pending: dsPending, today: dsTotal, overdue: 0, donePct: stats.dailyCompletionRate || 0, onTimePct: stats.dailyCompletionRate || 0 },
                  { name: "Today & Pending Tasks", to: "/mis-reports/today-tasks", total: dsTotal, pending: dsPending, today: dsTotal, overdue: 0, donePct: stats.dailyCompletionRate || 0, onTimePct: stats.dailyCompletionRate || 0 },
                  { name: "KPI / KRA & Dept", to: "/mis-reports/kpi-kra", total: stats.uniqueDepts || 0, pending: 0, today: stats.uniqueDepts || 0, overdue: 0, donePct: 100, onTimePct: 100 },
                ],
              },
              {
                key: "inventory",
                title: "Inventory (IMS)",
                subtitle: "Stock, Indents, Purchase Orders & Issues",
                icon: Briefcase,
                iconBg: "bg-orange-600 text-white",
                launchTo: "/ims/dashboard",
                launchLabel: "Launch Inventory (IMS)",
                total: 0,
                pending: 0,
                today: 0,
                overdue: 0,
                donePct: 0,
                onTimePct: 0,
                steps: [
                  { name: "IMS Dashboard", to: "/ims/dashboard", total: 0, pending: 0, today: 0, overdue: 0, donePct: 0, onTimePct: 0 },
                  { name: "Stock & Items", to: "/ims/stock", total: 0, pending: 0, today: 0, overdue: 0, donePct: 0, onTimePct: 0 },
                  { name: "Indents & POs", to: "/ims/indents", total: 0, pending: 0, today: 0, overdue: 0, donePct: 0, onTimePct: 0 },
                ],
              },
              {
                key: "dhaatu_sponge",
                title: "Hindustan Dhaatu Ltd (Sponge) Report",
                subtitle: "Stock, Transfer, Production, Sauda & MIS",
                icon: TrendingUp,
                iconBg: "bg-red-700 text-white",
                launchTo: "/plant/stock",
                launchLabel: "Launch Dhaatu Sponge Report",
                total: 7,
                pending: 0,
                today: 7,
                overdue: 0,
                donePct: 100,
                onTimePct: 100,
                steps: [
                  { name: "Stock & Transfer", to: "/plant/stock", total: 2, pending: 0, today: 2, overdue: 0, donePct: 100, onTimePct: 100 },
                  { name: "Production & Production 2", to: "/plant/production", total: 2, pending: 0, today: 2, overdue: 0, donePct: 100, onTimePct: 100 },
                  { name: "Sauda & MIS Report", to: "/plant/mis-report", total: 3, pending: 0, today: 3, overdue: 0, donePct: 100, onTimePct: 100 },
                ],
              },
              {
                key: "nandan_smelters",
                title: "Nandan Smelters Pvt Ltd Report",
                subtitle: "Stock, Transfer, Production, Sauda & MIS",
                icon: Landmark,
                iconBg: "bg-slate-700 text-white",
                launchTo: "/nandan-smelter/stock",
                launchLabel: "Launch Nandan Smelters Report",
                total: 7,
                pending: 0,
                today: 7,
                overdue: 0,
                donePct: 100,
                onTimePct: 100,
                steps: [
                  { name: "Stock & Transfer", to: "/nandan-smelter/stock", total: 2, pending: 0, today: 2, overdue: 0, donePct: 100, onTimePct: 100 },
                  { name: "Production & Production 2", to: "/nandan-smelter/production", total: 2, pending: 0, today: 2, overdue: 0, donePct: 100, onTimePct: 100 },
                  { name: "Sauda & MIS Report", to: "/nandan-smelter/mis-report", total: 3, pending: 0, today: 3, overdue: 0, donePct: 100, onTimePct: 100 },
                ],
              },
              {
                key: "dhaatu_billet",
                title: "Hindustan Dhaatu Ltd (Billet) Report",
                subtitle: "Billet Production, Sauda & MIS",
                icon: Shield,
                iconBg: "bg-zinc-700 text-white",
                launchTo: "/billet-system/mis-report",
                launchLabel: "Launch Dhaatu Billet Report",
                total: 1,
                pending: 0,
                today: 1,
                overdue: 0,
                donePct: 100,
                onTimePct: 100,
                steps: [
                  { name: "Billet MIS Report", to: "/billet-system/mis-report", total: 1, pending: 0, today: 1, overdue: 0, donePct: 100, onTimePct: 100 },
                ],
              },
              {
                key: "plant_system",
                title: "Plant System",
                subtitle: "MIS Dashboard, Nandan, Sponge, Dhaatu & Billet Reports",
                icon: Sparkles,
                iconBg: "bg-red-600 text-white",
                launchTo: "/plant-reports/mis",
                launchLabel: "Launch Plant System",
                total: 9,
                pending: 0,
                today: 9,
                overdue: 0,
                donePct: 100,
                onTimePct: 100,
                steps: [
                  { name: "MIS Dashboard", to: "/plant-reports/mis", total: 1, pending: 0, today: 1, overdue: 0, donePct: 100, onTimePct: 100 },
                  { name: "Plant Wise Reports", to: "/plant-reports/nandan", total: 6, pending: 0, today: 6, overdue: 0, donePct: 100, onTimePct: 100 },
                  { name: "Combined & History", to: "/plant-reports/combined", total: 2, pending: 0, today: 2, overdue: 0, donePct: 100, onTimePct: 100 },
                ],
              },
              {
                key: "global_settings",
                title: "Global Settings",
                subtitle: "Users, Roles, Departments & Access Control",
                icon: Settings2,
                iconBg: "bg-slate-800 text-white",
                launchTo: "/dashboard/global-settings",
                launchLabel: "Launch Global Settings",
                total: stats.uniqueNames || 0,
                pending: 0,
                today: stats.activeStatusCount || 0,
                overdue: 0,
                donePct: pct(stats.activeStatusCount, stats.uniqueNames || 1),
                onTimePct: 100,
                steps: [
                  { name: "Users & Roles", to: "/dashboard/global-settings", total: stats.uniqueNames || 0, pending: 0, today: stats.uniqueRoles || 0, overdue: 0, donePct: pct(stats.activeStatusCount, stats.uniqueNames || 1), onTimePct: 100 },
                  { name: "Departments & Status", to: "/dashboard/global-settings", total: stats.uniqueDepts || 0, pending: 0, today: stats.activeStatusCount || 0, overdue: 0, donePct: 100, onTimePct: 100 },
                ],
              },
            ];

            return modules.map((mod) => {
              const Icon = mod.icon;
              const isExpanded = expandedModules[mod.key] !== false;
              const ringStyle = (val, color) => ({
                background: `conic-gradient(${color} ${val * 3.6}deg, #e2e8f0 0deg)`,
              });

              return (
                <div key={mod.key} className="bg-white rounded-2xl p-5 sm:p-6 shadow-xs border border-slate-200/80 space-y-5">
                  {/* Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className={`h-11 w-11 rounded-xl ${mod.iconBg} flex items-center justify-center shrink-0 shadow-xs`}>
                        <Icon size={22} />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base sm:text-lg font-black text-slate-900 leading-snug">{mod.title}</h2>
                        <p className="text-xs text-slate-500 font-medium">{mod.steps.length} workflow steps · {mod.subtitle}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleModuleSteps(mod.key)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                      >
                        {isExpanded ? "Hide steps" : "Show steps"}
                        {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                        ACTIVE
                      </span>
                    </div>
                  </div>

                  {/* 4 Summary KPIs */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-slate-50/80 border border-slate-200/70 rounded-xl p-3.5">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">TOTAL TASK / RECORDS</span>
                      <div className="text-xl font-black text-slate-900 mt-1">{mod.total.toLocaleString("en-IN")}</div>
                    </div>
                    <div className="bg-slate-50/80 border border-slate-200/70 rounded-xl p-3.5">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">TOTAL PENDING</span>
                      <div className="text-xl font-black text-blue-600 mt-1">{mod.pending.toLocaleString("en-IN")}</div>
                    </div>
                    <div className="bg-slate-50/80 border border-slate-200/70 rounded-xl p-3.5">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">ACTIVE / TODAY</span>
                      <div className="text-xl font-black text-amber-600 mt-1">{mod.today.toLocaleString("en-IN")}</div>
                    </div>
                    <div className="bg-slate-50/80 border border-slate-200/70 rounded-xl p-3.5">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">OVERDUE / EXPIRED</span>
                      <div className="text-xl font-black text-rose-600 mt-1">{mod.overdue.toLocaleString("en-IN")}</div>
                    </div>
                  </div>

                  {/* 2 Circular Progress Rings */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="bg-slate-50/70 border border-slate-200/70 rounded-xl p-3.5 flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full flex items-center justify-center shrink-0" style={ringStyle(mod.donePct, "#2563eb")}>
                        <div className="w-9 h-9 rounded-full bg-white"></div>
                      </div>
                      <div>
                        <div className="text-lg font-black text-slate-900">{mod.donePct}%</div>
                        <div className="text-xs font-medium text-slate-500">Total done %</div>
                      </div>
                    </div>
                    <div className="bg-slate-50/70 border border-slate-200/70 rounded-xl p-3.5 flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full flex items-center justify-center shrink-0" style={ringStyle(mod.onTimePct, "#10b981")}>
                        <div className="w-9 h-9 rounded-full bg-white"></div>
                      </div>
                      <div>
                        <div className="text-lg font-black text-slate-900">{mod.onTimePct}%</div>
                        <div className="text-xs font-medium text-slate-500">Total done % on time</div>
                      </div>
                    </div>
                  </div>

                  {/* Steps in this System */}
                  {isExpanded && (
                    <div className="space-y-3">
                      <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        STEPS IN THIS SYSTEM ({mod.steps.length})
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                        {mod.steps.map((step) => (
                          <div key={step.name} className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-2xs hover:border-red-200 transition-colors space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-sm font-bold text-slate-900 truncate">{step.name}</h3>
                              <Link
                                to={step.to}
                                className="px-2.5 py-1 rounded-full text-[11px] font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200/80 shrink-0 transition-colors"
                              >
                                Open step
                              </Link>
                            </div>
                            <div className="grid grid-cols-4 gap-1.5 text-center">
                              <div className="bg-slate-50 rounded-lg py-1.5 px-1 border border-slate-100">
                                <span className="text-[9px] font-semibold text-slate-400 block">Total</span>
                                <span className="text-xs font-black text-slate-800">{step.total.toLocaleString("en-IN")}</span>
                              </div>
                              <div className="bg-slate-50 rounded-lg py-1.5 px-1 border border-slate-100">
                                <span className="text-[9px] font-semibold text-slate-400 block">Pending</span>
                                <span className="text-xs font-black text-blue-600">{step.pending.toLocaleString("en-IN")}</span>
                              </div>
                              <div className="bg-slate-50 rounded-lg py-1.5 px-1 border border-slate-100">
                                <span className="text-[9px] font-semibold text-slate-400 block">Today</span>
                                <span className="text-xs font-black text-amber-600">{step.today.toLocaleString("en-IN")}</span>
                              </div>
                              <div className="bg-slate-50 rounded-lg py-1.5 px-1 border border-slate-100">
                                <span className="text-[9px] font-semibold text-slate-400 block">Overdue</span>
                                <span className="text-xs font-black text-rose-600">{step.overdue.toLocaleString("en-IN")}</span>
                              </div>
                            </div>
                            <div className="space-y-1.5 pt-1">
                              <div>
                                <div className="flex justify-between text-[10px] font-semibold text-slate-500 mb-0.5">
                                  <span>Done %</span>
                                  <span className="text-slate-800 font-bold">{step.donePct}%</span>
                                </div>
                                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                  <div className="h-full bg-blue-600 rounded-full" style={{ width: `${step.donePct}%` }}></div>
                                </div>
                              </div>
                              <div>
                                <div className="flex justify-between text-[10px] font-semibold text-slate-500 mb-0.5">
                                  <span>Done % on time</span>
                                  <span className="text-slate-800 font-bold">{step.onTimePct}%</span>
                                </div>
                                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${step.onTimePct}%` }}></div>
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Bottom Full-Width Red CTA */}
                  <Link
                    to={mod.launchTo}
                    className="flex items-center justify-center gap-2 w-full py-3 px-4 bg-[#e7000b] hover:bg-[#c50009] text-white font-black text-xs sm:text-sm rounded-xl transition-all shadow-xs"
                  >
                    <span>{mod.launchLabel}</span>
                    <ArrowRight size={15} />
                  </Link>
                </div>
              );
            });
          })()}
          </div>
        </div>


      </div>
    </AdminLayout>
  );
}
