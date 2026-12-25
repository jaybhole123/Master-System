

import { useEffect } from "react"
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom"
import { Toaster } from "react-hot-toast"
import "./index.css"
import "./Hr-sysytem/src/index.css"
import "./Hr-sysytem/src/App.css"
import "./Petty-Cash/src/index.css"
import "./Daily-Shedular/src/index.css"
import "./Daily-Shedular/src/App.css"
import "./CoalSystem/src/index.css"
import "./CoalSystem/src/App.css"
import DocumentRoutes from "./modules/document/DocumentRoutes"

// --- Page Imports ---
import LoginPage from "./pages/LoginPage"
import AdminDashboard from "./pages/admin/Dashboard"
import AdminAssignTask from "./pages/admin/AssignTask"
import ChecklistTask from "./pages/admin/ChecklistTask"     // New
import MaintenanceTask from "./pages/admin/MaintenanceTask" // New
import RepairTask from "./pages/admin/RepairTask"           // New
import EATask from "./pages/admin/EATask"                   // New
import CalendarPage from "./pages/admin/CalendarPage"       // New
import QuickTask from "./pages/QuickTask"
import Demo from "./pages/user/Demo"
import Setting from "./pages/Setting"
import MisReport from "./pages/MisReport"
import MasterDashboard from "./pages/MasterDashboard"
import ProfilePage from "./pages/ProfilePage"
import GlobalSettings from "./pages/admin/GlobalSettings"
import HelpSlipPage from "./HelpSlip/src/pages/HelpSlip"
import HelpSlipSystemFlow from "./pages/admin/HelpSlipSystemFlow"

// --- HR System Imports ---
import HrSystemFlow from "./pages/admin/HrSystemFlow"
import HrDashboard from "./Hr-sysytem/src/pages/Dashboard"
import HrEmployeeMaster from "./Hr-sysytem/src/pages/EmployeeMaster"
import HrSalaryStructure from "./Hr-sysytem/src/pages/SalaryStructure"
import HrAttendance from "./Hr-sysytem/src/pages/Attendance"
import HrLeaveTracker from "./Hr-sysytem/src/pages/LeaveTracker"
import HrPayrollProcess from "./Hr-sysytem/src/pages/PayrollProcess"
import HrNetSalary from "./Hr-sysytem/src/pages/NetSalary"
import HrPayslip from "./Hr-sysytem/src/pages/Payslip"
import HrBankTransfer from "./Hr-sysytem/src/pages/BankTransfer"
import HrCreateIndent from "./Hr-sysytem/src/pages/Create-Indent"
import HrInventory from "./Hr-sysytem/src/pages/Inventory"
import HrOfferLetter from "./Hr-sysytem/src/pages/OfferLetter"
import HrBirthdate from "./Hr-sysytem/src/pages/BirthdatePage"
import CoalOfferLetter from "./Hr-sysytem/src/pages/CoalOfferLetter"
import HrEmployeeJoin from "./Hr-sysytem/src/pages/EmployeeJoin"
import HrWorkOrder from "./Hr-sysytem/src/pages/WorkOrder"

// --- Petty Cash Imports ---
import PettyCashSystemFlow from "./pages/admin/PettyCashSystemFlow"
import PettyDashboard from "./Petty-Cash/src/pages/AdminDashboard"
import PettyAddCase from "./Petty-Cash/src/pages/AddCase"
import PettyExpenses from "./Petty-Cash/src/pages/Expenses"
import PettyLedger from "./Petty-Cash/src/pages/Ledger"
import PettySummary from "./Petty-Cash/src/pages/Summary"
import PettySettings from "./Petty-Cash/src/pages/Settings"
import { initializeStorage } from "./Petty-Cash/src/utils/storageManager"

// --- Daily Scheduler Imports ---
import DailySchedulerSystemFlow from "./pages/admin/DailySchedulerSystemFlow"
import { SchedulerProvider } from "./Daily-Shedular/src/context/SchedulerContext"
import DailyDashboard from "./Daily-Shedular/src/pages/Dashboard"
import DailyWaitingList from "./Daily-Shedular/src/pages/WaitingList"
import DailySomedayTasks from "./Daily-Shedular/src/pages/SomedayTasks"
import DailyReports from "./Daily-Shedular/src/pages/Reports"
import DailyCalendarView from "./Daily-Shedular/src/pages/CalendarView"

// --- Coal System Imports ---
import CoalSystemFlow from "./pages/admin/CoalSystemFlow"
import CoalSystemApp from "./CoalSystem/src/App"

// --- Transport System Imports ---
import TransportSystemFlow from "./pages/admin/TransportSystemFlow"
import TransportDashboard from "./TransportSystem/src/pages/TransportDashboard"
import TruckReports from "./TransportSystem/src/pages/TruckReports"

import PurchaseTruck from "./TransportSystem/src/pages/PurchaseTruck"
import FastagSystem from "./TransportSystem/src/pages/FastagSystem"
import ChallanSystem from "./TransportSystem/src/pages/ChallanSystem"
import MonthlyTruckMaintenance from "./TransportSystem/src/pages/MonthlyTruckMaintenance"
import OrderDelivery from "./TransportSystem/src/pages/OrderDelivery"
import FreightReportSystem from "./TransportSystem/src/pages/FreightReportSystem"

// --- Inventory System (IMS) Imports ---
import { AppProvider as InventoryProvider } from "./Inventory_System/src/context/AppContext"
import InventoryApp from "./Inventory_System/src/App"

// --- Document Vault Imports ---
import "./DocumentVault/src/index.css"
import DocumentVaultSystemFlow from "./DocumentVault/src/pages/DocumentVaultSystemFlow"
import DocumentVaultApp from "./DocumentVault/src/pages/DocumentVaultApp"
import CompanyVaultPage from "./DocumentVault/src/pages/CompanyVaultPage"
import { VaultProvider } from "./DocumentVault/src/context/VaultContext"

// --- Data & Delegation Imports ---
import DataPage from "./pages/admin/DataPage"
import AdminDataPage from "./pages/admin/admin-data-page"
import AccountDataPage from "./pages/delegation"
import MyDelegation from "./pages/MyDelegation" // New
import AdminDelegationTask from "./pages/delegation-data"
import AllTasks from "./pages/admin/AllTasks"
import MyTasks from "./pages/admin/MyTasks" // New
import HolidayListPage from "./pages/admin/HolidayListPage"         // New
import WorkingDayCalendarPage from "./pages/admin/WorkingDayCalendarPage" // New
import AdminApprovalPage from "./pages/admin/AdminApprovalPage" // New
import NotificationsPage from "./pages/admin/Notifications"
import TrainingVideo from "./pages/admin/TrainingVideo"
import SystemFlow from "./pages/admin/SystemFlow"
import InsuranceManagement from "./pages/admin/InsuranceManagement"
import RentManagement from "./pages/admin/RentManagement"
import RentMaster from "./pages/admin/RentMaster"
import MonthlyTracker from "./pages/admin/MonthlyTracker"
import RentDashboard from "./pages/admin/RentDashboard"
import RentSystemFlow from "./pages/admin/RentSystemFlow"

// --- Layout & Components ---
import AdminLayout from "./components/layout/AdminLayout"
import RealtimeLogoutListener from "./components/RealtimeLogoutListener"
import { MagicToastProvider } from "./context/MagicToastContext"

// --- Auth Wrapper ---
export const ProtectedRoute = ({ children, allowedRoles = [] }) => {
    const username = (localStorage.getItem("user-name") || "").toLowerCase();
    const role = (localStorage.getItem("role") || "").toLowerCase();
    
    // Custom Permission Bypass
    const sysAccessStr = localStorage.getItem("system_access");
    const pageAccessStr = localStorage.getItem("page_access");
    const hasCustomPermissions = (sysAccessStr && sysAccessStr.length > 0) || (pageAccessStr && pageAccessStr.length > 0);

    if (!username) {
        return <Navigate to="/login" replace />
    }

    const isSuperAdmin = role === 'superadmin';

    if (!isSuperAdmin && !hasCustomPermissions && allowedRoles.length > 0 && !allowedRoles.map(r => r.toLowerCase()).includes(role)) {
        return <Navigate to="/dashboard/profile" replace />
    }

    return children
}

const SuperAdminRoute = ({ children }) => {
    const username = (localStorage.getItem("user-name") || "").toLowerCase();
    const role = (localStorage.getItem("role") || "").toLowerCase();

    if (!username || (username !== "admin" && role !== "superadmin")) {
        return <Navigate to="/dashboard/profile" replace />
    }

    return children
}

const HrWrapper = ({ children }) => (
    <ProtectedRoute>
        <AdminLayout>
            <div className="hr-system-container p-2 sm:p-4">
                {children}
            </div>
        </AdminLayout>
    </ProtectedRoute>
);

const PettyWrapper = ({ children }) => (
    <ProtectedRoute>
        <AdminLayout>
            <div className="petty-cash-container p-2 sm:p-4">
                {children}
            </div>
        </AdminLayout>
    </ProtectedRoute>
);

const DailySchedulerWrapper = ({ children }) => (
    <ProtectedRoute>
        <SchedulerProvider>
            <AdminLayout>
                <div className="daily-scheduler-container p-2 sm:p-4">
                    {children}
                </div>
            </AdminLayout>
        </SchedulerProvider>
    </ProtectedRoute>
);

const DailySchedulerFullWrapper = ({ children }) => (
    <ProtectedRoute>
        <SchedulerProvider>
            <AdminLayout noPadding={true}>
                <div className="daily-scheduler-container" style={{ width: '100%', height: '100%', padding: '8px 12px' }}>
                    {children}
                </div>
            </AdminLayout>
        </SchedulerProvider>
    </ProtectedRoute>
);

const CoalSystemWrapper = ({ children }) => (
    <ProtectedRoute>
        <AdminLayout noPadding={true}>
            <div className="coal-system-container flex flex-col flex-1 w-full min-h-full">
                {children}
            </div>
        </AdminLayout>
    </ProtectedRoute>
);

const TransportSystemWrapper = ({ children }) => (
    <ProtectedRoute>
        <AdminLayout noPadding={true}>
            <div className="transport-system-container flex flex-col flex-1 w-full min-h-full bg-gray-50">
                {children}
            </div>
        </AdminLayout>
    </ProtectedRoute>
);

const DocumentVaultWrapper = ({ children }) => (
    <ProtectedRoute>
        <AdminLayout noPadding={true}>
            <VaultProvider>
                <div className="document-vault-container flex flex-col flex-1 w-full min-h-full">
                    {children}
                </div>
            </VaultProvider>
        </AdminLayout>
    </ProtectedRoute>
);

const InventorySystemWrapper = ({ children }) => (
    <ProtectedRoute>
        <AdminLayout noPadding={true}>
            <InventoryProvider>
                <div className="ims-system-container flex flex-col flex-1 w-full min-h-full">
                    {children}
                </div>
            </InventoryProvider>
        </AdminLayout>
    </ProtectedRoute>
);

const PlantSystemWrapper = ({ children }) => (
    <ProtectedRoute>
        <AdminLayout noPadding={true}>
            <div className="plant-system-container flex flex-col flex-1 w-full min-h-full bg-slate-50 overflow-x-hidden">
                {children}
            </div>
        </AdminLayout>
    </ProtectedRoute>
);

const NandanSmelterWrapper = ({ children }) => (
    <ProtectedRoute>
        <AdminLayout noPadding={true}>
            <div className="nandan-smelter-container flex flex-col flex-1 w-full min-h-full bg-slate-50 overflow-x-hidden">
                {children}
            </div>
        </AdminLayout>
    </ProtectedRoute>
);

const BilletSystemWrapper = ({ children }) => (
    <ProtectedRoute>
        <AdminLayout noPadding={true}>
            <div className="billet-system-root flex flex-col flex-1 w-full min-h-full bg-slate-50 overflow-x-hidden">
                <div className="erp-content flex-1 p-4 sm:p-6 lg:p-8">
                    {children}
                </div>
            </div>
        </AdminLayout>
    </ProtectedRoute>
);

// --- Plant (Hindustan Datthu) Fallback Placeholders ---
const PlantPlaceholder = ({ name }) => (
    <div className="flex flex-col items-center justify-center p-12 text-center my-auto min-h-[60vh]">
        <div className="w-16 h-16 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center mb-4 text-2xl font-bold shadow-xs">
            🏭
        </div>
        <h2 className="text-xl font-bold text-slate-800 mb-2">{name}</h2>
        <p className="text-sm text-slate-500 max-w-md">
            The Plant module folder is not yet located in <code>src/Plant_Hindustan_Datthu</code>. Copy the folder to activate this page.
        </p>
    </div>
);

import PlantStock from './Plant_Hindustan_Datthu_Sopnge/src/pages/Stock';
import PlantItemTransfer from './Plant_Hindustan_Datthu_Sopnge/src/pages/ItemTransfer';
import PlantProduction from './Plant_Hindustan_Datthu_Sopnge/src/pages/Production';
import PlantProduction2 from './Plant_Hindustan_Datthu_Sopnge/src/pages/Production2';
import PlantSaudaScale from './Plant_Hindustan_Datthu_Sopnge/src/pages/SaudaScale';
import PlantSaudaPurchase from './Plant_Hindustan_Datthu_Sopnge/src/pages/SaudaPurchase';
import PlantMisReport from './Plant_Hindustan_Datthu_Sopnge/src/pages/MisReport';

// --- Nandan Smelters Pvt Ltd Plant Imports ---
import NandanStock from './Nandan_Smilter_Plant/src/pages/Stock';
import NandanItemTransfer from './Nandan_Smilter_Plant/src/pages/ItemTransfer';
import NandanProduction from './Nandan_Smilter_Plant/src/pages/Production';
import NandanProduction2 from './Nandan_Smilter_Plant/src/pages/Production2';
import NandanSaudaScale from './Nandan_Smilter_Plant/src/pages/SaudaScale';
import NandanSaudaPurchase from './Nandan_Smilter_Plant/src/pages/SaudaPurchase';
import NandanMisReport from './Nandan_Smilter_Plant/src/pages/MisReport';

// --- Hindustan Billet Imports ---
import BilletDashboard from './Hindustan_Billet/src/Dashboard';
import BilletConsumption from './Hindustan_Billet/src/Consumption';
import BilletReport from './Hindustan_Billet/src/Billet';
import BilletMisReport from './Hindustan_Billet/src/MisReport';

// --- Plant-System (Plant Reports & MIS) Import ---
import PlantReportsApp from './Plant-System/src/App';

// --- MIS System Imports ---
import { AuthProvider as MisAuthProvider } from './MIS_System/src/contexts/AuthContext';
import MisDashboard from './MIS_System/src/pages/admin/Dashboard';
import MisHistoryCommitment from './MIS_System/src/pages/admin/HistoryCommitment';
import MisTodayTasks from './MIS_System/src/pages/admin/TodayTasks';
import MisPendingTasks from './MIS_System/src/pages/admin/PendingTasks';
import MisKpiKra from './MIS_System/src/pages/admin/KpiKra';
import MisDepartmentReport from './MIS_System/src/pages/admin/Report';

const MisSystemWrapper = ({ children }) => (
    <ProtectedRoute>
        <AdminLayout noPadding={true}>
            <MisAuthProvider>
                <div className="mis-system-root flex flex-col flex-1 w-full min-h-full bg-slate-50 overflow-x-hidden">
                    <div className="mis-content flex-1 p-4 sm:p-6 lg:p-8">
                        {children}
                    </div>
                </div>
            </MisAuthProvider>
        </AdminLayout>
    </ProtectedRoute>
);

function App() {
    return (
        <MagicToastProvider>
            <Toaster position="top-right" />
            <Router>
                {/* Realtime listener handles logout logic across tabs */}
                <RealtimeLogoutListener />

                <Routes>
                    {/* --- Public Routes --- */}
                    <Route path="/" element={<Navigate to="/login" replace />} />
                    <Route path="/login" element={<LoginPage />} />

                    {/* --- Main Dashboard Redirect --- */}
                    {/* Redirects /dashboard to /dashboard/profile to ensure canonical URL */}
                    <Route path="/dashboard" element={<Navigate to="/dashboard/profile" replace />} />

                    {/* --- Master Dashboard --- */}
                    <Route 
                        path="/master-dashboard"
                        element={
                            <ProtectedRoute>
                                <SuperAdminRoute>
                                    <MasterDashboard />
                                </SuperAdminRoute>
                            </ProtectedRoute>
                        }
                    />

                    {/* --- Profile Route --- */}
                    <Route
                        path="/dashboard/profile"
                        element={
                            <ProtectedRoute>
                                <ProfilePage />
                            </ProtectedRoute>
                        }
                    />

                    {/* --- Core Dashboard Routes --- */}
                    <Route
                        path="/dashboard/admin"
                        element={
                            <ProtectedRoute>
                                <AdminDashboard />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/dashboard/demo"
                        element={
                            <ProtectedRoute>
                                <Demo />
                            </ProtectedRoute>
                        }
                    />

                    {/* --- Task Management (Admin Only) --- */}
                    <Route
                        path="/dashboard/assign-task"
                        element={
                            <ProtectedRoute allowedRoles={["admin", "HOD"]}>
                                <AdminAssignTask />
                            </ProtectedRoute>
                        }
                    />

                    {/* --- Rent Management --- */}
                    <Route
                        path="/dashboard/rent-management"
                        element={
                            <ProtectedRoute allowedRoles={["admin", "HOD"]}>
                                <RentManagement />
                            </ProtectedRoute>
                        }
                    />

                    {/* --- Rent Management Tracker --- */}
                    <Route
                        path="/dashboard/rent-tracker/system-flow"
                        element={
                            <ProtectedRoute allowedRoles={["admin", "HOD"]}>
                                <RentSystemFlow />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/dashboard/rent-tracker/dashboard"
                        element={
                            <ProtectedRoute allowedRoles={["admin", "HOD"]}>
                                <RentDashboard />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/dashboard/rent-tracker/master"
                        element={
                            <ProtectedRoute allowedRoles={["admin", "HOD"]}>
                                <RentMaster />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/dashboard/rent-tracker/monthly"
                        element={
                            <ProtectedRoute allowedRoles={["admin", "HOD"]}>
                                <MonthlyTracker />
                            </ProtectedRoute>
                        }
                    />

                    {/* --- Operational Tasks (All Authenticated Users) --- */}
                    {/* Based on snippet 2, these are open to all users. Add allowedRoles={['admin']} if they should be restricted. */}
                    <Route
                        path="/dashboard/quick-task"
                        element={
                            <ProtectedRoute>
                                <QuickTask />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/dashboard/checklist"
                        element={
                            <ProtectedRoute>
                                <ChecklistTask />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/dashboard/maintenance"
                        element={
                            <ProtectedRoute>
                                <MaintenanceTask />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/dashboard/repair"
                        element={
                            <ProtectedRoute>
                                <RepairTask />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/dashboard/ea-task"
                        element={
                            <ProtectedRoute>
                                <EATask />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/dashboard/calendar"
                        element={
                            <ProtectedRoute>
                                <CalendarPage />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/dashboard/task"
                        element={
                            <ProtectedRoute>
                                <AllTasks />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/dashboard/my-task"
                        element={
                            <ProtectedRoute allowedRoles={["superadmin"]}>
                                <MyTasks />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/dashboard/my-task/delegation"
                        element={
                            <ProtectedRoute allowedRoles={["superadmin"]}>
                                <MyDelegation />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/dashboard/holiday-list"
                        element={
                            <ProtectedRoute allowedRoles={["admin"]}>
                                <HolidayListPage />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/dashboard/working-day-calendar"
                        element={
                            <ProtectedRoute>
                                <WorkingDayCalendarPage />
                            </ProtectedRoute>
                        }
                    />

                    {/* --- Data & Reporting (Admin Only) --- */}
                    <Route
                        path="/dashboard/data"
                        element={
                            <ProtectedRoute allowedRoles={["admin", "HOD"]}>
                                <DataPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/dashboard/data/:category"
                        element={
                            <ProtectedRoute>
                                <DataPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/dashboard/admin-data"
                        element={
                            <ProtectedRoute allowedRoles={["admin", "HOD"]}>
                                <AdminDataPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/dashboard/delegation"
                        element={
                            <ProtectedRoute>
                                <AccountDataPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/dashboard/delegation-data"
                        element={
                            <ProtectedRoute allowedRoles={["admin", "HOD"]}>
                                <AdminDelegationTask />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/dashboard/admin-approval"
                        element={
                            <ProtectedRoute allowedRoles={["admin", "HOD"]}>
                                <AdminApprovalPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/dashboard/mis-report"
                        element={
                            <ProtectedRoute allowedRoles={["admin"]}>
                                <MisReport />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/dashboard/notifications"
                        element={
                            <ProtectedRoute>
                                <NotificationsPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/dashboard/training-video"
                        element={
                            <ProtectedRoute>
                                <TrainingVideo />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/dashboard/system-flow"
                        element={
                            <ProtectedRoute>
                                <SystemFlow />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/dashboard/insurance"
                        element={
                            <ProtectedRoute>
                                <InsuranceManagement />
                            </ProtectedRoute>
                        }
                    />

                    {/* --- Settings (Admin Only) --- */}
                    <Route
                        path="/dashboard/setting"
                        element={
                            <ProtectedRoute allowedRoles={["admin"]}>
                                <Setting />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/dashboard/global-settings"
                        element={
                            <ProtectedRoute allowedRoles={["admin"]}>
                                <GlobalSettings />
                            </ProtectedRoute>
                        }
                    />

                    {/* --- Help Slip --- */}
                    <Route
                        path="/dashboard/help-slip/system-flow"
                        element={
                            <ProtectedRoute>
                                <AdminLayout>
                                    <div className="h-full overflow-y-auto w-full">
                                        <HelpSlipSystemFlow />
                                    </div>
                                </AdminLayout>
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/dashboard/help-slip"
                        element={
                            <ProtectedRoute>
                                <AdminLayout>
                                    <div className="h-full overflow-y-auto w-full">
                                        <HelpSlipPage />
                                    </div>
                                </AdminLayout>
                            </ProtectedRoute>
                        }
                    />

                    {/* --- HR System Routes --- */}
                    <Route path="/hr/system-flow" element={<HrWrapper><HrSystemFlow /></HrWrapper>} />
                    <Route path="/hr" element={<HrWrapper><HrDashboard /></HrWrapper>} />
                    <Route path="/hr/dashboard" element={<HrWrapper><HrDashboard /></HrWrapper>} />
                    <Route path="/hr/employee-master" element={<HrWrapper><HrEmployeeMaster /></HrWrapper>} />
                    <Route path="/hr/salary-structure" element={<HrWrapper><HrSalaryStructure /></HrWrapper>} />
                    <Route path="/hr/attendance" element={<HrWrapper><HrAttendance /></HrWrapper>} />
                    <Route path="/hr/leave-tracker" element={<HrWrapper><HrLeaveTracker /></HrWrapper>} />
                    <Route path="/hr/leaves" element={<Navigate to="/hr/leave-tracker" replace />} />
                    <Route path="/hr/payroll-process" element={<HrWrapper><HrPayrollProcess /></HrWrapper>} />
                    <Route path="/hr/process" element={<Navigate to="/hr/payroll-process" replace />} />
                    <Route path="/hr/net-salary" element={<HrWrapper><HrNetSalary /></HrWrapper>} />
                    <Route path="/hr/payslip" element={<HrWrapper><HrPayslip /></HrWrapper>} />
                    <Route path="/hr/bank-transfer" element={<HrWrapper><HrBankTransfer /></HrWrapper>} />
                    <Route path="/hr/bank" element={<Navigate to="/hr/bank-transfer" replace />} />
                    <Route path="/hr/create-indent" element={<HrWrapper><HrCreateIndent /></HrWrapper>} />
                    <Route path="/hr/indent" element={<Navigate to="/hr/create-indent" replace />} />
                    <Route path="/hr/inventory" element={<HrWrapper><HrInventory /></HrWrapper>} />
                    <Route path="/hr/employee-join" element={<HrWrapper><HrEmployeeJoin /></HrWrapper>} />
                    <Route path="/hr/offer-letter" element={<HrWrapper><HrOfferLetter /></HrWrapper>} />
                    <Route path="/hr/birthdates" element={<HrWrapper><HrBirthdate /></HrWrapper>} />

                    {/* --- Letter System Routes --- */}
                    <Route path="/letter/offer-letter" element={<HrWrapper><CoalOfferLetter /></HrWrapper>} />
                    <Route path="/letter/work-order" element={<HrWrapper><HrWorkOrder /></HrWrapper>} />

                    {/* --- Petty Cash System Routes --- */}
                    <Route path="/petty-cash/system-flow" element={<PettyWrapper><PettyCashSystemFlow /></PettyWrapper>} />
                    <Route path="/petty-cash" element={<PettyWrapper><PettyDashboard /></PettyWrapper>} />
                    <Route path="/petty-cash/dashboard" element={<PettyWrapper><PettyDashboard /></PettyWrapper>} />
                    <Route path="/petty-cash/add-case" element={<PettyWrapper><PettyAddCase /></PettyWrapper>} />
                    <Route path="/petty-cash/expenses" element={<PettyWrapper><PettyExpenses /></PettyWrapper>} />
                    <Route path="/petty-cash/ledger" element={<PettyWrapper><PettyLedger /></PettyWrapper>} />
                    <Route path="/petty-cash/summary" element={<PettyWrapper><PettySummary /></PettyWrapper>} />
                    <Route path="/petty-cash/settings" element={<PettyWrapper><PettySettings /></PettyWrapper>} />

                    {/* --- Daily Scheduler System Routes --- */}
                    <Route path="/daily-scheduler/system-flow" element={<DailySchedulerWrapper><DailySchedulerSystemFlow /></DailySchedulerWrapper>} />
                    <Route path="/daily-scheduler" element={<DailySchedulerWrapper><DailyDashboard /></DailySchedulerWrapper>} />
                    <Route path="/daily-scheduler/dashboard" element={<DailySchedulerWrapper><DailyDashboard /></DailySchedulerWrapper>} />
                    <Route path="/daily-scheduler/waiting-list" element={<DailySchedulerWrapper><DailyWaitingList /></DailySchedulerWrapper>} />
                    <Route path="/daily-scheduler/someday" element={<DailySchedulerWrapper><DailySomedayTasks /></DailySchedulerWrapper>} />
                    <Route path="/daily-scheduler/reports" element={<DailySchedulerWrapper><DailyReports /></DailySchedulerWrapper>} />
                    <Route path="/daily-scheduler/calendar" element={<DailySchedulerFullWrapper><DailyCalendarView /></DailySchedulerFullWrapper>} />

                    {/* --- Coal System Routes --- */}
                    <Route path="/coal-system/system-flow" element={<CoalSystemWrapper><CoalSystemFlow /></CoalSystemWrapper>} />
                    <Route path="/coal-system" element={<Navigate to="/coal-system/dashboard" replace />} />
                    <Route path="/coal-system/dashboard" element={<CoalSystemWrapper><CoalSystemApp page="dashboard" hideNavigation={true} /></CoalSystemWrapper>} />
                    <Route path="/coal-system/auction" element={<CoalSystemWrapper><CoalSystemApp page="auction" hideNavigation={true} /></CoalSystemWrapper>} />
                    <Route path="/coal-system/secl-intimation" element={<CoalSystemWrapper><CoalSystemApp page="secl-intimation" hideNavigation={true} /></CoalSystemWrapper>} />
                    <Route path="/coal-system/secl-payment" element={<CoalSystemWrapper><CoalSystemApp page="secl-payment-advice" hideNavigation={true} /></CoalSystemWrapper>} />
                    <Route path="/coal-system/sales-order" element={<CoalSystemWrapper><CoalSystemApp page="sales-order" hideNavigation={true} /></CoalSystemWrapper>} />
                    <Route path="/coal-system/work-order" element={<CoalSystemWrapper><CoalSystemApp page="work-order" hideNavigation={true} /></CoalSystemWrapper>} />
                    <Route path="/coal-system/dispatch" element={<CoalSystemWrapper><CoalSystemApp page="dispatch" hideNavigation={true} /></CoalSystemWrapper>} />
                    <Route path="/coal-system/invoice" element={<CoalSystemWrapper><CoalSystemApp page="invoice" hideNavigation={true} /></CoalSystemWrapper>} />
                    <Route path="/coal-system/transport-payment" element={<CoalSystemWrapper><CoalSystemApp page="transport-payment" hideNavigation={true} /></CoalSystemWrapper>} />
                    <Route path="/coal-system/refund-lapse" element={<CoalSystemWrapper><CoalSystemApp page="refund-lapse" hideNavigation={true} /></CoalSystemWrapper>} />
                    <Route path="/coal-system/sauda-scale" element={<CoalSystemWrapper><CoalSystemApp page="sauda-scale" hideNavigation={true} /></CoalSystemWrapper>} />

                    {/* --- Transport System Routes --- */}
                    <Route path="/transport-system/system-flow" element={<TransportSystemWrapper><TransportSystemFlow /></TransportSystemWrapper>} />
                    <Route path="/transport-system" element={<Navigate to="/transport-system/dashboard" replace />} />
                    <Route path="/transport-system/dashboard" element={<TransportSystemWrapper><TransportDashboard /></TransportSystemWrapper>} />
                    <Route path="/transport-system/truck-reports" element={<TransportSystemWrapper><TruckReports /></TransportSystemWrapper>} />

                    <Route path="/transport-system/purchase-truck" element={<TransportSystemWrapper><PurchaseTruck /></TransportSystemWrapper>} />
                    <Route path="/transport-system/fastag" element={<TransportSystemWrapper><FastagSystem /></TransportSystemWrapper>} />
                    <Route path="/transport-system/Challan" element={<TransportSystemWrapper><ChallanSystem /></TransportSystemWrapper>} />
                    <Route path="/transport-system/monthly-truck-maintenance" element={<TransportSystemWrapper><MonthlyTruckMaintenance /></TransportSystemWrapper>} />
                    <Route path="/transport-system/order-delivery" element={<TransportSystemWrapper><OrderDelivery /></TransportSystemWrapper>} />
                    <Route path="/transport-system/freight-report" element={<TransportSystemWrapper><FreightReportSystem /></TransportSystemWrapper>} />

                    {/* --- Document Vault System Routes --- */}
                    <Route path="/document-vault/system-flow" element={<DocumentVaultWrapper><DocumentVaultSystemFlow /></DocumentVaultWrapper>} />
                    <Route path="/document-vault" element={<DocumentVaultWrapper><DocumentVaultApp /></DocumentVaultWrapper>} />
                    <Route path="/document-vault/company" element={<DocumentVaultWrapper><CompanyVaultPage /></DocumentVaultWrapper>} />

                    {/* --- Inventory System (IMS) Routes --- */}
                    <Route path="/inventory-system" element={<Navigate to="/inventory-system/dashboard" replace />} />
                    <Route path="/inventory-system/dashboard" element={<InventorySystemWrapper><InventoryApp page="dashboard" hideNavigation={true} /></InventorySystemWrapper>} />
                    <Route path="/inventory-system/ims" element={<InventorySystemWrapper><InventoryApp page="ims" hideNavigation={true} /></InventorySystemWrapper>} />
                    <Route path="/inventory-system/txns" element={<InventorySystemWrapper><InventoryApp page="txns" hideNavigation={true} /></InventorySystemWrapper>} />
                    <Route path="/inventory-system/reorder" element={<InventorySystemWrapper><InventoryApp page="reorder" hideNavigation={true} /></InventorySystemWrapper>} />
                    <Route path="/inventory-system/reports" element={<InventorySystemWrapper><InventoryApp page="reports" hideNavigation={true} /></InventorySystemWrapper>} />
                    <Route path="/inventory-system/masters" element={<InventorySystemWrapper><InventoryApp page="masters" hideNavigation={true} /></InventorySystemWrapper>} />

                    {/* --- Plant (Hindustan Datthu) System Routes --- */}
                    <Route path="/plant" element={<Navigate to="/plant/stock" replace />} />
                    <Route path="/plant/stock" element={<PlantSystemWrapper><PlantStock /></PlantSystemWrapper>} />
                    <Route path="/plant/transfer" element={<PlantSystemWrapper><PlantItemTransfer /></PlantSystemWrapper>} />
                    <Route path="/plant/production" element={<PlantSystemWrapper><PlantProduction /></PlantSystemWrapper>} />
                    <Route path="/plant/production2" element={<PlantSystemWrapper><PlantProduction2 /></PlantSystemWrapper>} />
                    <Route path="/plant/sauda-scale" element={<PlantSystemWrapper><PlantSaudaScale /></PlantSystemWrapper>} />
                    <Route path="/plant/sauda-purchase" element={<PlantSystemWrapper><PlantSaudaPurchase /></PlantSystemWrapper>} />
                    <Route path="/plant/mis-report" element={<PlantSystemWrapper><PlantMisReport /></PlantSystemWrapper>} />

                    {/* --- Nandan Smelters Pvt Ltd Report Routes --- */}
                    <Route path="/nandan-smelter" element={<Navigate to="/nandan-smelter/stock" replace />} />
                    <Route path="/nandan-smelter/stock" element={<NandanSmelterWrapper><NandanStock /></NandanSmelterWrapper>} />
                    <Route path="/nandan-smelter/transfer" element={<NandanSmelterWrapper><NandanItemTransfer /></NandanSmelterWrapper>} />
                    <Route path="/nandan-smelter/production" element={<NandanSmelterWrapper><NandanProduction /></NandanSmelterWrapper>} />
                    <Route path="/nandan-smelter/production2" element={<NandanSmelterWrapper><NandanProduction2 /></NandanSmelterWrapper>} />
                    <Route path="/nandan-smelter/sauda-scale" element={<NandanSmelterWrapper><NandanSaudaScale /></NandanSmelterWrapper>} />
                    <Route path="/nandan-smelter/sauda-sale" element={<NandanSmelterWrapper><NandanSaudaScale /></NandanSmelterWrapper>} />
                    <Route path="/nandan-smelter/sauda-purchase" element={<NandanSmelterWrapper><NandanSaudaPurchase /></NandanSmelterWrapper>} />
                    <Route path="/nandan-smelter/mis-report" element={<NandanSmelterWrapper><NandanMisReport /></NandanSmelterWrapper>} />

                    {/* --- Hindustan Billet System Routes --- */}
                    <Route path="/billet-system" element={<Navigate to="/billet-system/dashboard" replace />} />
                    <Route path="/billet-system/dashboard" element={<BilletSystemWrapper><BilletDashboard /></BilletSystemWrapper>} />
                    <Route path="/billet-system/consumption" element={<BilletSystemWrapper><BilletConsumption /></BilletSystemWrapper>} />
                    <Route path="/billet-system/billet" element={<BilletSystemWrapper><BilletReport /></BilletSystemWrapper>} />
                    <Route path="/billet-system/mis-report" element={<BilletSystemWrapper><BilletMisReport /></BilletSystemWrapper>} />

                    {/* --- Plant-System (Plant Reports & MIS) Routes --- */}
                    <Route path="/plant-reports" element={<Navigate to="/plant-reports/mis" replace />} />
                    <Route path="/plant-reports/mis" element={<PlantSystemWrapper><PlantReportsApp page="mis" hideNavigation={true} /></PlantSystemWrapper>} />
                    <Route path="/plant-reports/nandan" element={<PlantSystemWrapper><PlantReportsApp page="nandan" hideNavigation={true} /></PlantSystemWrapper>} />
                    <Route path="/plant-reports/sponge" element={<PlantSystemWrapper><PlantReportsApp page="sponge" hideNavigation={true} /></PlantSystemWrapper>} />
                    <Route path="/plant-reports/dhaatu" element={<PlantSystemWrapper><PlantReportsApp page="dhaatu" hideNavigation={true} /></PlantSystemWrapper>} />
                    <Route path="/plant-reports/wire" element={<PlantSystemWrapper><PlantReportsApp page="wire" hideNavigation={true} /></PlantSystemWrapper>} />
                    <Route path="/plant-reports/dbillet" element={<PlantSystemWrapper><PlantReportsApp page="dbillet" hideNavigation={true} /></PlantSystemWrapper>} />
                    <Route path="/plant-reports/billet" element={<PlantSystemWrapper><PlantReportsApp page="billet" hideNavigation={true} /></PlantSystemWrapper>} />
                    <Route path="/plant-reports/combined" element={<PlantSystemWrapper><PlantReportsApp page="rpt" hideNavigation={true} /></PlantSystemWrapper>} />
                    <Route path="/plant-reports/history" element={<PlantSystemWrapper><PlantReportsApp page="hst" hideNavigation={true} /></PlantSystemWrapper>} />

                    {/* --- MIS Reports Routes --- */}
                    <Route path="/mis-reports" element={<Navigate to="/mis-reports/dashboard" replace />} />
                    <Route path="/mis-reports/dashboard" element={<MisSystemWrapper><MisDashboard /></MisSystemWrapper>} />
                    <Route path="/mis-reports/today-tasks" element={<MisSystemWrapper><MisTodayTasks /></MisSystemWrapper>} />
                    <Route path="/mis-reports/pending-tasks" element={<MisSystemWrapper><MisPendingTasks /></MisSystemWrapper>} />
                    <Route path="/mis-reports/history-commitment" element={<MisSystemWrapper><MisHistoryCommitment /></MisSystemWrapper>} />
                    <Route path="/mis-reports/kpi-kra" element={<MisSystemWrapper><MisKpiKra /></MisSystemWrapper>} />
                    <Route path="/mis-reports/department" element={<MisSystemWrapper><MisDepartmentReport /></MisSystemWrapper>} />

                    {/* --- Backward Compatibility Redirects (From Snippet 1) --- */}
                    {/* These catch old URLs and forward them to the new structure */}
                    <Route path="/admin/*" element={<Navigate to="/dashboard/admin" replace />} />
                    <Route path="/admin/dashboard" element={<Navigate to="/dashboard/admin" replace />} />
                    <Route path="/admin/quick" element={<Navigate to="/dashboard/quick-task" replace />} />
                    <Route path="/admin/assign-task" element={<Navigate to="/dashboard/assign-task" replace />} />
                    <Route path="/admin/delegation-task" element={<Navigate to="/dashboard/delegation-data" replace />} />
                    <Route path="/admin/mis-report" element={<Navigate to="/dashboard/mis-report" replace />} />
                    {/* --- Document & Substruction Routes --- */}
                    <Route 
                        path="/*" 
                        element={
                            <ProtectedRoute>
                                <DocumentRoutes />
                            </ProtectedRoute>
                        } 
                    />

                </Routes>
            </Router>
        </MagicToastProvider>
    )
}

export default App