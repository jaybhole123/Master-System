import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from '../../components/layout/AdminLayout';
import { 
  Search, Plus, Building2, X, Edit, Trash2, FileText, FileSpreadsheet, 
  Clock, CheckCircle2, Check, AlertCircle, TrendingUp, Users, Shield, 
  ArrowRight, LayoutDashboard, Phone, ExternalLink, Calendar as CalendarIcon, 
  Sparkles, Wallet, Banknote, GitFork, RotateCw, Eye
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import supabase from '../../SupabaseClient';
import toast from 'react-hot-toast';
import { usePagePermission } from '../../hooks/usePagePermission';

const RentMaster = () => {
  const { canWrite } = usePagePermission("Rent Management Tracker", "Rent Master");
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [selectedRecordForHistory, setSelectedRecordForHistory] = useState(null);
  const [historyData, setHistoryData] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  
  // Agreement Renewal Modal State
  const [renewalModalOpen, setRenewalModalOpen] = useState(false);
  const [renewalRecord, setRenewalRecord] = useState(null);
  const [renewalEndDate, setRenewalEndDate] = useState('');
  const [renewalMonthlyRent, setRenewalMonthlyRent] = useState('');
  const [renewalRemarks, setRenewalRemarks] = useState('');
  const [renewalAutoGenerate, setRenewalAutoGenerate] = useState(true);
  const [isSubmittingRenewal, setIsSubmittingRenewal] = useState(false);

  const [mockData, setMockData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [documentFiles, setDocumentFiles] = useState([]);
  const documentFilesRef = React.useRef([]);
  const [documentFileNames, setDocumentFileNames] = useState([]);
  const [isUploading, setIsUploading] = useState(false);

  const fetchRentMasterData = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('rent_master')
        .select('*')
        .order('id', { ascending: false });

      if (error) throw error;

      // Map snake_case to camelCase
      const mappedData = data.map(item => {
        let parsedDoc = [];
        if (item.document) {
          if (Array.isArray(item.document)) {
            parsedDoc = item.document;
          } else if (typeof item.document === 'string' && item.document.trim()) {
            if (item.document.includes('|||')) {
              // New format: ||| separated URLs
              parsedDoc = item.document.split('|||').map(s => s.trim()).filter(Boolean);
            } else if (item.document.trim().startsWith('[')) {
              // Old JSON format
              try {
                parsedDoc = JSON.parse(item.document);
              } catch (e) {
                parsedDoc = [item.document];
              }
            } else {
              // Single URL (no splitting by comma since URLs can contain commas in query params)
              parsedDoc = [item.document];
            }
          }
        }
        return {
          id: item.id,
          propertyName: item.property_name || '',
          tenantName: item.tenant_name || '',
          tenantContact: item.tenant_contact || '',
          ownerName: item.owner_name || '',
          monthlyRent: item.monthly_rent || '',
          securityDeposit: item.security_deposit || '',
          agreementStart: item.agreement_start || '',
          agreementEnd: item.agreement_end || '',
          rentDueDateStart: item.rent_due_date_start || '',
          rentDueDateEnd: item.rent_due_date_end || '',
          paymentMode: item.payment_mode || 'Cash',
          bankDetails: item.bank_details || '',
          electricity: item.electricity || 'Exclude',
          electricityAmount: item.electricity_amount ?? '',
          electricityStatus: item.electricity_status || 'Unpaid',
          maintenance: item.maintenance || 'Exclude',
          remarks: item.remarks || '',
          document: parsedDoc
        };
      });
      setMockData(mappedData);
    } catch (error) {
      console.error('Error fetching rent master data:', error);
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRentMasterData();
  }, []);

  const getRecordStatus = (record) => {
    if (record.status === 'Done' || record.status === 'Received') {
      if (record.received_date && record.due_date_start && record.due_date_end && 
          record.received_date >= record.due_date_start && record.received_date <= record.due_date_end) {
        return 'On Time';
      }
      return 'Received';
    }
    const today = new Date().toISOString().split('T')[0];
    if (record.due_date_end && today > record.due_date_end) return 'Delay';
    return 'Pending';
  };

  const getDelayDays = (record) => {
    if (!record.due_date_end) return 0;
    const endDate = new Date(record.due_date_end);
    const checkDate = (record.status === 'Done' || record.status === 'Received') && record.received_date 
      ? new Date(record.received_date) 
      : new Date();
    const diff = Math.floor((checkDate - endDate) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 0;
  };

  const historyStats = React.useMemo(() => {
    let pending = 0, onTime = 0, done = 0, delay = 0;
    historyData.forEach(r => {
      const s = getRecordStatus(r);
      if (s === 'Pending') pending++;
      else if (s === 'On Time') onTime++;
      else if (s === 'Received') done++;
      else if (s === 'Delay') delay++;
    });
    return { total: historyData.length, pending, onTime, done, delay };
  }, [historyData]);

  const openHistoryModal = async (record) => {
    setSelectedRecordForHistory(record);
    setHistoryModalOpen(true);
    setHistoryLoading(true);
    try {
      const { data, error } = await supabase
        .from('rent_monthly_tracker')
        .select('*')
        .eq('rent_master_id', record.id)
        .order('id', { ascending: false });

      if (error) throw error;
      
      let trackerData = data;
      if (!trackerData || trackerData.length === 0) {
        const { data: nameData, error: nameError } = await supabase
          .from('rent_monthly_tracker')
          .select('*')
          .eq('property', record.propertyName)
          .order('id', { ascending: false });
        
        if (!nameError && nameData) {
           trackerData = nameData;
        }
      }

      setHistoryData(trackerData || []);
    } catch (err) {
      console.error('Error fetching history:', err);
      toast.error('Failed to load history');
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleDownloadHistoryPDF = () => {
    const doc = new jsPDF('landscape');
    const pageWidth = doc.internal.pageSize.getWidth();
    
    // Header Bar
    doc.setFillColor(220, 38, 38);
    doc.rect(0, 0, pageWidth, 25, 'F');
    
    // Add title styling
    doc.setFontSize(20);
    doc.setTextColor(255, 255, 255);
    doc.setFont(undefined, 'bold');
    doc.text("Rent History Report", 14, 16);
    
    doc.setFontSize(10);
    doc.setTextColor(255, 230, 230);
    doc.setFont(undefined, 'normal');
    doc.text(`Generated on: ${new Date().toLocaleDateString()}`, pageWidth - 14, 16, { align: 'right' });
    
    // Property info
    doc.setFontSize(12);
    doc.setTextColor(30, 41, 59);
    doc.setFont(undefined, 'bold');
    doc.text(`Property: ${selectedRecordForHistory?.propertyName || ''}`, 14, 38);
    
    doc.setFontSize(11);
    doc.setTextColor(71, 85, 105);
    doc.setFont(undefined, 'normal');
    doc.text(`Tenant: ${selectedRecordForHistory?.tenantName || ''}`, 14, 45);
    
    // Draw stats cards
    const cardY = 52;
    const cardHeight = 18;
    const cardWidth = 52;
    const gap = 4;
    const startX = 14;

    const cards = [
      { title: "Total Months", value: historyStats.total, color: [71, 85, 105], bg: [248, 250, 252] },
      { title: "Pending", value: historyStats.pending, color: [234, 88, 12], bg: [255, 237, 213] },
      { title: "On Time", value: historyStats.onTime, color: [22, 163, 74], bg: [220, 252, 231] },
      { title: "Received", value: historyStats.done, color: [37, 99, 235], bg: [219, 234, 254] },
      { title: "Delay", value: historyStats.delay, color: [220, 38, 38], bg: [254, 226, 226] }
    ];

    cards.forEach((card, index) => {
      const x = startX + index * (cardWidth + gap);
      // Card Background
      doc.setFillColor(...card.bg);
      doc.setDrawColor(226, 232, 240); // slate-200
      doc.roundedRect(x, cardY, cardWidth, cardHeight, 2, 2, 'FD');
      
      // Title
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.setFont(undefined, 'normal');
      doc.text(card.title, x + 5, cardY + 7);
      
      // Value
      doc.setFontSize(14);
      doc.setTextColor(...card.color);
      doc.setFont(undefined, 'bold');
      doc.text(card.value.toString(), x + 5, cardY + 15);
    });
    
    autoTable(doc, {
      startY: 78,
      head: [['Month', 'Property', 'Tenant', 'Rent (Rs)', 'Status', 'Due Range', 'Received Date', 'Delay', 'Payment Mode', 'Bank Name & Details']],
      body: historyData.map(record => {
        const s = getRecordStatus(record);
        const isPaid = s === 'Done' || s === 'Received' || s === 'On Time' || record.received_date;
        return [
          record.month,
          record.property,
          record.tenant,
          record.rent,
          isPaid ? 'Paid' : 'Non Paid',
          `${formatDate(record.due_date_start)} to ${formatDate(record.due_date_end)}`,
          formatDate(record.received_date),
          getDelayDays(record) > 0 ? `${getDelayDays(record)} days` : '-',
          record.payment_mode,
          record.bank_details || '-'
        ];
      }),
      theme: 'grid',
      headStyles: { 
        fillColor: [220, 38, 38], 
        textColor: 255, 
        fontStyle: 'bold',
        fontSize: 10,
        halign: 'center'
      },
      bodyStyles: { 
        fontSize: 9,
        textColor: 50,
        valign: 'middle'
      },
      alternateRowStyles: { 
        fillColor: [250, 250, 250] 
      },
      columnStyles: {
        3: { halign: 'right' },
        6: { halign: 'center', textColor: [220, 38, 38] }
      }
    });
    
    doc.save(`Rent_History_${selectedRecordForHistory?.propertyName || 'Report'}.pdf`);
  };

  const [formData, setFormData] = useState({
    propertyName: '',
    tenantName: '',
    tenantContact: '',
    ownerName: '',
    monthlyRent: '',
    securityDeposit: '',
    agreementStart: '',
    agreementEnd: '',
    rentDueDateStart: '',
    rentDueDateEnd: '',
    paymentMode: 'Cash',
    bankDetails: '',
    electricity: 'Exclude',
    electricityAmount: '',
    electricityStatus: 'Unpaid',
    maintenance: 'Exclude',
    remarks: '',
    document: []
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setIsUploading(true);
      
      // DEBUG: Check both state and ref for files
      console.log('=== SUBMIT DEBUG ===');
      console.log('documentFiles (state):', documentFiles);
      console.log('documentFiles (state) length:', documentFiles ? documentFiles.length : 'null/undefined');
      console.log('documentFilesRef.current:', documentFilesRef.current);
      console.log('documentFilesRef.current length:', documentFilesRef.current ? documentFilesRef.current.length : 'null/undefined');
      
      // Use ref as fallback if state is empty
      const filesToUpload = (documentFiles && documentFiles.length > 0) ? documentFiles : documentFilesRef.current;
      console.log('filesToUpload:', filesToUpload);
      console.log('filesToUpload length:', filesToUpload ? filesToUpload.length : 'null/undefined');
      
      // Start with existing document URLs
      let documentUrls = [];
      if (Array.isArray(formData.document)) {
        documentUrls = [...formData.document];
      } else if (typeof formData.document === 'string' && formData.document.trim()) {
        try {
          const parsed = JSON.parse(formData.document);
          documentUrls = Array.isArray(parsed) ? parsed : [formData.document];
        } catch {
          documentUrls = formData.document.split('|||').filter(Boolean);
        }
      }

      // Upload new files one by one (sequential to avoid filename collision)
      if (filesToUpload && filesToUpload.length > 0) {
        for (let i = 0; i < filesToUpload.length; i++) {
          const file = filesToUpload[i];
          const fileExt = file.name.split('.').pop();
          // Unique filename: timestamp + index + random string
          const uniqueId = `${Date.now()}_${i}_${Math.random().toString(36).substring(2, 8)}`;
          const fileName = `rent_docs/${uniqueId}.${fileExt}`;
          
          console.log(`Uploading file ${i + 1}/${documentFiles.length}: ${file.name} as ${fileName}`);
          
          const { data: uploadData, error: uploadError } = await supabase.storage
            .from('task-instructions')
            .upload(fileName, file);
            
          if (uploadError) {
            console.error(`Upload error for ${file.name}:`, uploadError);
            alert(`Upload failed for: ${file.name}\nError: ${uploadError.message}`);
            throw uploadError;
          }
          
          console.log(`Upload success for ${file.name}:`, uploadData);
          
          const { data: publicUrlData } = supabase.storage
            .from('task-instructions')
            .getPublicUrl(fileName);
          
          console.log(`Public URL for ${file.name}:`, publicUrlData.publicUrl);
          documentUrls.push(publicUrlData.publicUrl);
        }
      }

      // Store as ||| separated string (avoids comma issues in URLs)
      const documentString = documentUrls.length > 0 ? documentUrls.join('|||') : '';
      console.log('Final document string to save:', documentString);

      const payload = {
        property_name: formData.propertyName,
        tenant_name: formData.tenantName,
        tenant_contact: formData.tenantContact,
        owner_name: formData.ownerName,
        monthly_rent: formData.monthlyRent ? Number(formData.monthlyRent) : 0,
        security_deposit: formData.securityDeposit ? Number(formData.securityDeposit) : 0,
        agreement_start: formData.agreementStart || null,
        agreement_end: formData.agreementEnd || null,
        rent_due_date_start: formData.rentDueDateStart,
        rent_due_date_end: formData.rentDueDateEnd,
        payment_mode: formData.paymentMode,
        bank_details: formData.bankDetails,
        electricity: formData.electricity,
        electricity_amount: formData.electricityAmount !== '' ? Number(formData.electricityAmount) : null,
        electricity_status: formData.electricityStatus || 'Unpaid',
        maintenance: formData.maintenance,
        remarks: formData.remarks,
        document: documentString,
        updated_at: new Date().toISOString()
      };

      console.log('Payload being sent to Supabase:', payload);

      let savedRecordId = editingId;

      if (editingId) {
        const { data, error } = await supabase
          .from('rent_master')
          .update(payload)
          .eq('id', editingId)
          .select();
        
        if (error) {
          console.error("Supabase Update Error:", error);
          alert('DB Update Error:\n' + JSON.stringify(error, null, 2));
          throw error;
        }
        console.log('Update success:', data);
        toast.success('Record updated successfully');
      } else {
        const { data, error } = await supabase
          .from('rent_master')
          .insert([payload])
          .select();
        
        if (error) {
          console.error("Supabase Insert Error:", error);
          alert('DB Insert Error:\n' + JSON.stringify(error, null, 2));
          throw error;
        }
        console.log('Insert success:', data);
        savedRecordId = data && data[0] ? data[0].id : null;
        toast.success('Record added successfully');
      }

      // Auto-generate monthly tracker records if agreement period is present
      if (payload.agreement_start && payload.agreement_end) {
        await generateMonthlyTrackerRecords({
          id: savedRecordId,
          propertyName: payload.property_name,
          tenantName: payload.tenant_name,
          tenantContact: payload.tenant_contact,
          monthlyRent: payload.monthly_rent,
          agreementStart: payload.agreement_start,
          agreementEnd: payload.agreement_end,
          rentDueDateStart: payload.rent_due_date_start,
          rentDueDateEnd: payload.rent_due_date_end,
          paymentMode: payload.payment_mode,
          bankDetails: payload.bank_details,
          remarks: payload.remarks
        }, false);
      }

      setIsModalOpen(false);
      setEditingId(null);
      setDocumentFiles([]);
      documentFilesRef.current = [];
      setFormData({
        propertyName: '', tenantName: '', tenantContact: '', ownerName: '', monthlyRent: '', securityDeposit: '', agreementStart: '', agreementEnd: '', rentDueDateStart: '', rentDueDateEnd: '', paymentMode: 'Cash', bankDetails: '', electricity: 'Exclude', electricityAmount: '', electricityStatus: 'Unpaid', maintenance: 'Exclude', remarks: '', document: []
      });
      fetchRentMasterData();
    } catch (error) {
      console.error('Error saving record:', error);
      toast.error(error.message || 'Failed to save record');
    } finally {
      setIsUploading(false);
    }
  };

  const generateMonthlyTrackerRecords = async (record, showToast = true) => {
    if (!record.agreementStart || !record.agreementEnd) {
      if (showToast) toast.error('Agreement Start and Agreement End dates are required to generate tracker schedule');
      return;
    }

    try {
      if (showToast) toast.loading('Generating monthly rent tracker records...', { id: 'gen-tracker' });

      const start = new Date(record.agreementStart);
      const end = new Date(record.agreementEnd);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        if (showToast) toast.error('Invalid agreement dates', { id: 'gen-tracker' });
        return;
      }

      if (start > end) {
        if (showToast) toast.error('Agreement Start date must be before Agreement End date', { id: 'gen-tracker' });
        return;
      }

      // 1. Fetch existing tracker records for this rent_master_id or property to prevent duplicate month entries
      let query = supabase.from('rent_monthly_tracker').select('id, month, rent_master_id, property');
      if (record.id) {
        query = query.or(`rent_master_id.eq.${record.id},property.ilike.${record.propertyName}`);
      } else {
        query = query.ilike('property', record.propertyName);
      }
      const { data: existingRows, error: fetchErr } = await query;
      if (fetchErr) {
        console.warn('Error checking existing tracker rows:', fetchErr);
      }

      const existingMonthsSet = new Set(
        (existingRows || []).map(r => (r.month || '').trim().toLowerCase())
      );

      // 2. Iterate through each month from start to end
      const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
      ];

      const calculateDueDate = (dayString, year, monthIdx) => {
        if (!dayString) return null;
        const day = parseInt(dayString, 10);
        if (isNaN(day)) return null;
        // Last day of this specific month
        const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
        const safeDay = Math.min(day, daysInMonth);
        const yyyy = year;
        const mm = String(monthIdx + 1).padStart(2, '0');
        const dd = String(safeDay).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
      };

      const rowsToInsert = [];
      
      // Do not create records for months that have already passed in the current year/calendar.
      // Start from the current month (or agreement start month if it is in the future).
      const now = new Date();
      const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const agreementStartMonth = new Date(start.getFullYear(), start.getMonth(), 1);
      
      let cur = agreementStartMonth < currentMonthStart ? new Date(currentMonthStart) : new Date(agreementStartMonth);
      const endMonth = new Date(end.getFullYear(), end.getMonth(), 1);

      while (cur <= endMonth) {
        const curYear = cur.getFullYear();
        const curMonthIdx = cur.getMonth();
        const monthName = monthNames[curMonthIdx];

        // Format stored in monthly tracker: e.g. "May 2026" or "May"
        // Let's store "MonthName Year" (e.g. "November 2026") or check if MonthName matches
        const monthLabel = `${monthName} ${curYear}`;
        const shortMonthLabel = monthName;

        // Check if already created
        const alreadyExists = 
          existingMonthsSet.has(monthLabel.toLowerCase()) || 
          existingMonthsSet.has(shortMonthLabel.toLowerCase());

        if (!alreadyExists) {
          const dueDateStart = calculateDueDate(record.rentDueDateStart, curYear, curMonthIdx);
          const dueDateEnd = calculateDueDate(record.rentDueDateEnd, curYear, curMonthIdx);

          rowsToInsert.push({
            rent_master_id: record.id || null,
            month: monthLabel,
            property: record.propertyName,
            tenant: record.tenantName,
            rent: record.monthlyRent ? Number(record.monthlyRent) : 0,
            electricity_amount: record.electricityAmount !== undefined && record.electricityAmount !== null && record.electricityAmount !== '' ? Number(record.electricityAmount) : 0,
            electricity_status: record.electricityStatus || 'Unpaid',
            due_date_start: dueDateStart,
            due_date_end: dueDateEnd,
            received_date: null,
            payment_mode: record.paymentMode || 'Cash',
            bank_details: record.bankDetails || '',
            status: 'Pending',
            remarks: `Auto-generated agreement tenure (${record.agreementStart} to ${record.agreementEnd})`,
            updated_at: new Date().toISOString()
          });
        }

        // Advance to next month
        cur.setMonth(cur.getMonth() + 1);
      }

      if (rowsToInsert.length === 0) {
        if (showToast) {
          toast.success('All monthly tracker cycles for this agreement already exist!', { id: 'gen-tracker' });
        }
        return;
      }

      const { error: insertErr } = await supabase
        .from('rent_monthly_tracker')
        .insert(rowsToInsert);

      if (insertErr) throw insertErr;

      if (showToast) {
        toast.success(`Generated ${rowsToInsert.length} monthly rent tracker records!`, { id: 'gen-tracker' });
      }
    } catch (err) {
      console.error('Error generating tracker schedule:', err);
      if (showToast) toast.error(`Failed to generate schedule: ${err.message}`, { id: 'gen-tracker' });
    }
  };

  const openRenewalModal = (record) => {
    setRenewalRecord(record);
    setRenewalEndDate('');
    setRenewalMonthlyRent(record.monthlyRent || '');
    setRenewalRemarks('');
    setRenewalAutoGenerate(true);
    setRenewalModalOpen(true);
  };

  const handleRenewalSubmit = async (e) => {
    e.preventDefault();
    if (!renewalRecord || !renewalEndDate) {
      toast.error('Please enter a valid Agreement End Date');
      return;
    }

    try {
      setIsSubmittingRenewal(true);
      const updatedPayload = {
        agreement_end: renewalEndDate,
        monthly_rent: renewalMonthlyRent ? Number(renewalMonthlyRent) : Number(renewalRecord.monthlyRent || 0),
        remarks: renewalRemarks,
        updated_at: new Date().toISOString()
      };

      const { error } = await supabase
        .from('rent_master')
        .update(updatedPayload)
        .eq('id', renewalRecord.id);

      if (error) throw error;

      toast.success(`Agreement renewed successfully till ${formatDate(renewalEndDate)}!`);

      // If auto-generate tracker is checked, create future tracker records up to the new agreement_end date
      if (renewalAutoGenerate) {
        await generateMonthlyTrackerRecords({
          ...renewalRecord,
          monthlyRent: updatedPayload.monthly_rent,
          agreementEnd: renewalEndDate
        }, true);
      }

      setRenewalModalOpen(false);
      setRenewalRecord(null);
      fetchRentMasterData();
    } catch (err) {
      console.error('Error renewing agreement:', err);
      toast.error(`Failed to renew agreement: ${err.message}`);
    } finally {
      setIsSubmittingRenewal(false);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this property record?')) {
      try {
        const { error } = await supabase.from('rent_master').delete().eq('id', id);
        if (error) throw error;
        toast.success('Record deleted successfully');
        fetchRentMasterData();
      } catch (error) {
        console.error('Error deleting record:', error);
        toast.error('Failed to delete record');
      }
    }
  };
  const formatDate = (dateString) => {
    if (!dateString || typeof dateString !== 'string') return '-';
    // Ensure dateString is yyyy-mm-dd
    const parts = dateString.split('-');
    if (parts.length !== 3) return dateString;
    const [year, month, day] = parts;
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${day}-${monthNames[parseInt(month, 10) - 1]}-${year}`;
  };

  const handleDownloadPDF = () => {
    const doc = new jsPDF('landscape');
    
    // Add title styling
    doc.setFontSize(22);
    doc.setTextColor(220, 38, 38); // Red color
    doc.text("Rent Master Report", 14, 20);
    
    // Add subtitle / date
    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 14, 27);
    
    autoTable(doc, {
      startY: 35,
      head: [['Property', 'Tenant', 'Contact', 'Rent (Rs)', 'Deposit (Rs)', 'Agreement', 'Due Range', 'Mode & Bank', 'Remarks']],
      body: filteredData.map(record => [
        record.propertyName,
        record.tenantName,
        record.tenantContact,
        record.monthlyRent,
        record.securityDeposit,
        `${formatDate(record.agreementStart)} to\n${formatDate(record.agreementEnd)}`,
        `${record.rentDueDateStart} to ${record.rentDueDateEnd} of each month`,
        `${record.paymentMode}${record.bankDetails ? `\n${record.bankDetails}` : ''}`,
        record.remarks || '-'
      ]),
      theme: 'grid',
      headStyles: { 
        fillColor: [220, 38, 38], // Red header
        textColor: 255, 
        fontStyle: 'bold',
        fontSize: 9,
        halign: 'center'
      },
      bodyStyles: { 
        fontSize: 8,
        textColor: 50,
        valign: 'middle'
      },
      alternateRowStyles: { 
        fillColor: [250, 250, 250] 
      },
      columnStyles: {
        3: { halign: 'right' },
        4: { halign: 'right' }
      }
    });
    
    doc.save("rent_master.pdf");
  };

  const handleDownloadExcel = () => {
    const exportData = filteredData.map(record => ({
      'Property Name': record.propertyName,
      'Tenant Name': record.tenantName,
      'Tenant Contact': record.tenantContact,
      'Owner/Landlord Name': record.ownerName,
      'Monthly Rent': record.monthlyRent,
      'Security Deposit': record.securityDeposit,
      'Agreement Start': formatDate(record.agreementStart),
      'Agreement End': formatDate(record.agreementEnd),
      'Rent Due Range': `${record.rentDueDateStart} to ${record.rentDueDateEnd} of each month`,
      'Payment Mode': record.paymentMode,
      Electricity: record.electricity,
      Maintenance: record.maintenance,
      Remarks: record.remarks
    }));
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "RentMaster");
    XLSX.writeFile(workbook, "rent_master.xlsx");
  };

  const handleUpdate = (id) => {
    const record = mockData.find(item => item.id === id);
    if (record) {
      setFormData({
        propertyName: record.propertyName || '',
        tenantName: record.tenantName || '',
        tenantContact: record.tenantContact || '',
        ownerName: record.ownerName || '',
        monthlyRent: record.monthlyRent || '',
        securityDeposit: record.securityDeposit || '',
        agreementStart: record.agreementStart || '',
        agreementEnd: record.agreementEnd || '',
        rentDueDateStart: record.rentDueDateStart || '',
        rentDueDateEnd: record.rentDueDateEnd || '',
        paymentMode: record.paymentMode || 'Cash',
        bankDetails: record.bankDetails || '',
        electricity: record.electricity || 'Exclude',
        electricityAmount: record.electricityAmount !== undefined && record.electricityAmount !== null ? record.electricityAmount : '',
        electricityStatus: record.electricityStatus || 'Unpaid',
        maintenance: record.maintenance || 'Exclude',
        remarks: record.remarks || '',
        document: record.document || []
      });
      setEditingId(id);
      setDocumentFiles([]);
      setIsModalOpen(true);
    }
  };

  const [filterTab, setFilterTab] = useState('ALL'); // 'ALL' or 'EXPIRED'

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  const totalProperties = mockData.length;
  const totalMonthlyYield = mockData.reduce((sum, item) => sum + (Number(item.monthlyRent) || 0), 0);
  const totalSecurityDeposit = mockData.reduce((sum, item) => sum + (Number(item.securityDeposit) || 0), 0);
  const avgRent = totalProperties > 0 ? Math.round(totalMonthlyYield / totalProperties) : 0;
  const docsCount = mockData.filter(item => item.document && item.document.length > 0).length;

  // Expired Agreements calculation
  const expiredRecords = useMemo(() => {
    return mockData.filter(item => item.agreementEnd && item.agreementEnd < todayStr);
  }, [mockData, todayStr]);

  const expiredCount = expiredRecords.length;

  const filteredData = mockData.filter(record => {
    if (filterTab === 'EXPIRED') {
      if (!record.agreementEnd || record.agreementEnd >= todayStr) return false;
    }
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      (record.propertyName || '').toLowerCase().includes(q) ||
      (record.tenantName || '').toLowerCase().includes(q) ||
      (record.tenantContact || '').toLowerCase().includes(q) ||
      (record.ownerName || '').toLowerCase().includes(q)
    );
  });

  return (
    <AdminLayout>
      <div className="w-full px-3 sm:px-6 py-2 space-y-7 animate-in fade-in duration-300">
        
        {/* ═══════════ HEADER & CONTROLS ═══════════ */}
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 pb-2 border-b border-slate-200/80">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 border border-red-200/80 text-[11px] font-bold text-red-600 mb-2 uppercase tracking-wider shadow-2xs">
              <Building2 className="h-3.5 w-3.5 text-red-500" />
              <span>Asset & Tenancy Repository</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Rent Master Directory
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Manage property profiles, tenant contracts, custody documents, and payment settings
            </p>
          </div>
          
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input 
                type="text"
                placeholder="Search properties, tenants, owners..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-4 py-2 border border-slate-200/90 rounded-xl text-xs bg-white focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 w-full transition-all shadow-2xs"
              />
            </div>

            <Link
              to="/dashboard/rent-tracker/system-flow"
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all shadow-2xs"
            >
              <GitFork className="h-3.5 w-3.5 text-red-600 transform rotate-90" />
              <span>System Flow</span>
            </Link>

            <Link
              to="/dashboard/rent-tracker/dashboard"
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all shadow-2xs"
            >
              <LayoutDashboard className="h-3.5 w-3.5 text-slate-600" />
              <span>Analytics</span>
            </Link>

            <button 
              onClick={handleDownloadPDF}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all shadow-2xs"
              title="Download PDF"
            >
              <FileText className="h-3.5 w-3.5 text-red-500" />
              <span>PDF</span>
            </button>

            <button 
              onClick={handleDownloadExcel}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all shadow-2xs"
              title="Download Excel"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              <span>Excel</span>
            </button>

            {canWrite && (
              <button 
                onClick={() => {
                  setEditingId(null);
                  setDocumentFiles([]);
                  setFormData({
                    propertyName: '', tenantName: '', tenantContact: '', ownerName: '', monthlyRent: '', securityDeposit: '', agreementStart: '', agreementEnd: '', rentDueDateStart: '', rentDueDateEnd: '', paymentMode: 'Cash', bankDetails: '', electricity: 'Exclude', electricityAmount: '', electricityStatus: 'Unpaid', maintenance: 'Exclude', remarks: '', document: []
                  });
                  setIsModalOpen(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>Add Record</span>
              </button>
            )}
          </div>
        </div>

        {/* ═══════════ TOP KPI METRICS - 6 IN SINGLE ROW ═══════════ */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: '10px' }}>
          
          {/* 1. Total Properties */}
          <div 
            onClick={() => setFilterTab('ALL')}
            className={`bg-white rounded-xl p-2.5 sm:py-2.5 sm:px-3 border shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between group min-w-0 cursor-pointer ${
              filterTab === 'ALL' ? 'border-blue-400 ring-2 ring-blue-500/20' : 'border-slate-200/80'
            }`}
            title="Click to view all properties"
          >
            <div className="flex items-center justify-between mb-1.5 gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate" title="Total Units">
                Total Properties
              </span>
              <div className="p-1 rounded-lg shrink-0 bg-blue-50 text-blue-600">
                <Building2 className="h-3.5 w-3.5" />
              </div>
            </div>
            <div className="text-base sm:text-lg font-black text-blue-700 tracking-tight leading-tight group-hover:text-red-600 transition-colors truncate">
              {totalProperties} Units
            </div>
            <div className="text-[10px] text-emerald-600 mt-0.5 font-bold truncate">
              100% Occupied
            </div>
          </div>

          {/* 2. Monthly Portfolio */}
          <div className="bg-white rounded-xl p-2.5 sm:py-2.5 sm:px-3 border border-slate-200/80 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between group min-w-0">
            <div className="flex items-center justify-between mb-1.5 gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate" title="Monthly Yield">
                Monthly Portfolio
              </span>
              <div className="p-1 rounded-lg shrink-0 bg-emerald-50 text-emerald-600">
                <TrendingUp className="h-3.5 w-3.5" />
              </div>
            </div>
            <div className="text-base sm:text-lg font-black text-emerald-700 tracking-tight leading-tight group-hover:text-red-600 transition-colors truncate">
              ₹ {totalMonthlyYield.toLocaleString('en-IN')}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5 font-medium truncate">
              Projected Yield / Month
            </div>
          </div>

          {/* 3. Security Deposit */}
          <div className="bg-white rounded-xl p-2.5 sm:py-2.5 sm:px-3 border border-slate-200/80 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between group min-w-0">
            <div className="flex items-center justify-between mb-1.5 gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate" title="Security Deposit">
                Security Deposit
              </span>
              <div className="p-1 rounded-lg shrink-0 bg-rose-50 text-rose-600">
                <Shield className="h-3.5 w-3.5" />
              </div>
            </div>
            <div className="text-base sm:text-lg font-black text-rose-600 tracking-tight leading-tight group-hover:text-red-600 transition-colors truncate">
              ₹ {totalSecurityDeposit.toLocaleString('en-IN')}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5 font-medium truncate">
              Held in Custody
            </div>
          </div>

          {/* 4. Average Rent */}
          <div className="bg-white rounded-xl p-2.5 sm:py-2.5 sm:px-3 border border-slate-200/80 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between group min-w-0">
            <div className="flex items-center justify-between mb-1.5 gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate" title="Average Rent">
                Average Rent / Unit
              </span>
              <div className="p-1 rounded-lg shrink-0 bg-purple-50 text-purple-600">
                <Banknote className="h-3.5 w-3.5" />
              </div>
            </div>
            <div className="text-base sm:text-lg font-black text-purple-700 tracking-tight leading-tight group-hover:text-red-600 transition-colors truncate">
              ₹ {avgRent.toLocaleString('en-IN')}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5 font-medium truncate">
              Per Property Average
            </div>
          </div>

          {/* 5. Expired Agreements - Dedicated Renewal Alert Card */}
          <div 
            onClick={() => setFilterTab(prev => prev === 'EXPIRED' ? 'ALL' : 'EXPIRED')}
            className={`bg-white rounded-xl p-2.5 sm:py-2.5 sm:px-3 border shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between group min-w-0 cursor-pointer ${
              filterTab === 'EXPIRED' 
                ? 'border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/30' 
                : expiredCount > 0 
                  ? 'border-amber-300 bg-amber-50/20' 
                  : 'border-slate-200/80'
            }`}
            title="Click to filter expired agreements for renewal"
          >
            <div className="flex items-center justify-between mb-1.5 gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 truncate" title="Expired Agreements">
                Expired Agreements
              </span>
              <div className={`p-1 rounded-lg shrink-0 ${expiredCount > 0 ? 'bg-amber-100 text-amber-600 animate-pulse' : 'bg-slate-100 text-slate-500'}`}>
                <RotateCw className="h-3.5 w-3.5" />
              </div>
            </div>
            <div className="text-base sm:text-lg font-black text-amber-600 tracking-tight leading-tight group-hover:text-amber-700 transition-colors truncate flex items-center gap-1.5">
              <span>{expiredCount} Units</span>
              {expiredCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-700 border border-amber-300">
                  Needs Action
                </span>
              )}
            </div>
            <div className="text-[10px] text-amber-700 mt-0.5 font-bold truncate flex items-center justify-between">
              <span>{filterTab === 'EXPIRED' ? 'Showing Expired' : 'Click to Filter'}</span>
              <span className="underline">Renew</span>
            </div>
          </div>

          {/* 6. Documents Attached */}
          <div className="bg-white rounded-xl p-2.5 sm:py-2.5 sm:px-3 border border-slate-200/80 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between group min-w-0">
            <div className="flex items-center justify-between mb-1.5 gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate" title="Documents Attached">
                Documents Attached
              </span>
              <div className="p-1 rounded-lg shrink-0 bg-teal-50 text-teal-600">
                <FileText className="h-3.5 w-3.5" />
              </div>
            </div>
            <div className="text-base sm:text-lg font-black text-teal-700 tracking-tight leading-tight group-hover:text-red-600 transition-colors truncate">
              {docsCount} Records
            </div>
            <div className="text-[10px] text-teal-600 mt-0.5 font-bold truncate">
              Lease Files Attached
            </div>
          </div>

        </div>

        {/* Expired Filter Active Notice Banner */}
        {filterTab === 'EXPIRED' && (
          <div className="bg-amber-50 border border-amber-200/90 rounded-xl p-3 flex items-center justify-between shadow-2xs animate-in fade-in">
            <div className="flex items-center gap-2 text-xs text-amber-800 font-bold">
              <RotateCw className="h-4 w-4 text-amber-600" />
              <span>Filtering: Showing {filteredData.length} Expired Agreements that require renewal</span>
            </div>
            <button
              onClick={() => setFilterTab('ALL')}
              className="text-xs font-bold text-amber-700 hover:text-amber-900 px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 transition-colors flex items-center gap-1"
            >
              <X className="h-3.5 w-3.5" />
              <span>Show All Properties</span>
            </button>
          </div>
        )}

        <div className="desktop-table-view bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden md:block">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">S.No.</th>
                  <th className="px-3 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap text-center">View</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Property Name</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Tenant Name</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Tenant Contact No.</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Owner/Landlord Name</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Monthly Rent</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Security Deposit</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Agreement Start</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Agreement End</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Rent Due Range</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Payment Mode</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Bank Name & Details</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Electricity</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Maintenance</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Remarks</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Document</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredData.length === 0 ? (
                  <tr>
                    <td colSpan="18" className="px-4 py-8 text-center text-sm text-slate-500">
                      No records found
                    </td>
                  </tr>
                ) : (
                  filteredData.map((record, index) => (
                  <tr key={record.id} className="hover:bg-slate-50/80 transition-colors cursor-pointer group" onClick={(e) => {
                    if (e.target.closest('button') || e.target.closest('a') || e.target.closest('.action-cell')) return;
                    openHistoryModal(record);
                  }}>
                    <td className="px-4 py-4 whitespace-nowrap text-xs font-bold text-slate-400">{index + 1}</td>
                    <td className="px-3 py-4 whitespace-nowrap text-center action-cell">
                      <button
                        onClick={(e) => { e.stopPropagation(); openHistoryModal(record); }}
                        title="View Rent Ledger & History"
                        className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 hover:scale-105 transition-all shadow-2xs inline-flex items-center justify-center"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="text-sm font-extrabold text-slate-900 group-hover:text-red-600 transition-colors flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5 text-red-500 shrink-0" />
                        <span>{record.propertyName}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm font-bold text-slate-800">{record.tenantName}</td>
                    <td className="px-4 py-4 whitespace-nowrap text-xs text-slate-600">
                      {record.tenantContact ? (
                        <a 
                          href={`https://wa.me/91${record.tenantContact.replace(/[^0-9]/g, '')}`} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold transition-colors"
                          title="Click to WhatsApp"
                        >
                          <Phone className="h-3 w-3" />
                          <span>{record.tenantContact}</span>
                        </a>
                      ) : '-'}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-xs font-medium text-slate-600">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold">{record.ownerName || '-'}</span>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm font-black text-slate-900">
                      ₹{Number(record.monthlyRent || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-xs font-bold text-slate-600">
                      ₹{Number(record.securityDeposit || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-xs text-slate-600 font-medium">{formatDate(record.agreementStart)}</td>
                    <td className="px-4 py-4 whitespace-nowrap text-xs text-slate-600 font-medium">
                      <div className="flex items-center gap-1.5">
                        <span>{formatDate(record.agreementEnd)}</span>
                        <button
                          onClick={(e) => { e.stopPropagation(); openRenewalModal(record); }}
                          title="Renew Agreement Tenure"
                          className="p-1 rounded hover:bg-amber-100 text-amber-600 transition-colors"
                        >
                          <RotateCw className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-xs text-slate-700 font-semibold">
                      {record.rentDueDateStart && record.rentDueDateEnd ? `${record.rentDueDateStart} to ${record.rentDueDateEnd} of month` : '-'}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        record.paymentMode?.toLowerCase() === 'cash' ? 'bg-amber-50 text-amber-700 border border-amber-200/60' : 'bg-blue-50 text-blue-700 border border-blue-200/60'
                      }`}>
                        {record.paymentMode || 'Cash'}
                      </span>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-xs text-slate-600 max-w-[150px] truncate" title={record.bankDetails || ''}>
                      {record.bankDetails || '-'}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-slate-800">
                            {record.electricityAmount ? `₹${record.electricityAmount}` : '₹0'}
                          </span>
                          <span className={`inline-flex px-1.5 py-0.5 rounded text-[9px] font-bold ${
                            record.electricityStatus?.toLowerCase() === 'paid' 
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60' 
                              : 'bg-rose-50 text-rose-700 border border-rose-200/60'
                          }`}>
                            {record.electricityStatus?.toLowerCase() === 'paid' ? 'Paid' : 'Non Paid'}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400">
                          Type: {record.electricity || 'Exclude'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        record.maintenance?.toLowerCase() === 'include' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {record.maintenance || 'Exclude'}
                      </span>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-xs text-slate-500 max-w-[120px] truncate" title={record.remarks || ''}>
                      {record.remarks || '-'}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm action-cell">
                      {record.document && record.document.length > 0 ? (
                        <div className="flex flex-col gap-1">
                          {record.document.map((docUrl, idx) => (
                            <a 
                              key={idx} 
                              href={docUrl} 
                              target="_blank" 
                              rel="noopener noreferrer" 
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg transition-colors font-bold text-[10px] w-max shadow-2xs"
                            >
                              <FileText className="h-3 w-3" />
                              View Doc {record.document.length > 1 ? idx + 1 : ''}
                            </a>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400 text-xs">-</span>
                      )}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-right text-sm font-medium action-cell">
                      {canWrite ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <button 
                            onClick={(e) => { e.stopPropagation(); openRenewalModal(record); }} 
                            title="Renew Agreement (Update End Date & Rent)" 
                            className="p-1.5 bg-amber-50 text-amber-600 rounded-lg hover:bg-amber-100 transition-colors shadow-2xs group flex items-center gap-1 font-bold text-[11px]"
                          >
                            <RotateCw className="h-3.5 w-3.5" />
                            <span className="hidden xl:inline">Renew</span>
                          </button>
                          <button 
                            onClick={(e) => { e.stopPropagation(); generateMonthlyTrackerRecords(record, true); }} 
                            title="Generate/Sync Monthly Tracker for Entire Agreement Period" 
                            className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg hover:bg-emerald-100 transition-colors shadow-2xs group flex items-center gap-1"
                          >
                            <CalendarIcon className="h-3.5 w-3.5" />
                          </button>
                          <button 
                            onClick={(e) => { e.stopPropagation(); handleUpdate(record.id); }} 
                            title="Update Profile" 
                            className="p-1.5 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors shadow-2xs"
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </button>
                          <button 
                            onClick={(e) => { e.stopPropagation(); handleDelete(record.id); }} 
                            title="Delete Record" 
                            className="p-1.5 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-100 transition-colors shadow-2xs"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-xs italic">View Only</span>
                      )}
                    </td>
                  </tr>
                )))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Mobile View */}
        <div className="mobile-cards-view md:hidden flex flex-col gap-4">
          {filteredData.length === 0 ? (
            <div className="text-center py-8 text-sm text-slate-500 bg-white rounded-xl border border-slate-200">
              No records found
            </div>
          ) : (
            filteredData.map((record, index) => (
              <div key={record.id} className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 relative cursor-pointer active:scale-[0.99] transition-transform" onClick={() => openHistoryModal(record)}>
                <div className="flex justify-between items-start mb-3 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="font-bold text-slate-900 text-lg">{record.propertyName}</h3>
                    <p className="text-slate-500 text-sm font-medium mt-0.5">{record.tenantName}</p>
                  </div>
                  <span className="bg-red-50 text-red-600 text-sm font-bold px-2.5 py-1 rounded-lg">₹{record.monthlyRent}</span>
                </div>
                
                <div className="grid grid-cols-2 gap-y-3 gap-x-2 text-sm mb-4">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider mb-0.5">Contact</span>
                    <span className="font-medium text-slate-700">{record.tenantContact}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider mb-0.5">Deposit</span>
                    <span className="font-medium text-slate-700">₹{record.securityDeposit}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider mb-0.5">Agreement End</span>
                    <span className="font-medium text-slate-700">{formatDate(record.agreementEnd)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider mb-0.5">Rent Due</span>
                    <span className="font-medium text-slate-700">{record.rentDueDateStart ? `${record.rentDueDateStart} to ${record.rentDueDateEnd}` : '-'}</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 mb-4" onClick={(e) => e.stopPropagation()}>
                  {record.document && record.document.length > 0 && record.document.map((docUrl, idx) => (
                    <a key={idx} href={docUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors font-medium text-[11px]">
                      <FileText className="h-3.5 w-3.5" />
                      View Doc {record.document.length > 1 ? idx + 1 : ''}
                    </a>
                  ))}
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100" onClick={(e) => e.stopPropagation()}>
                  <button onClick={() => handleUpdate(record.id)} title="Update" className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors text-xs font-semibold">
                    <Edit className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button onClick={() => handleDelete(record.id)} title="Delete" className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors text-xs font-semibold">
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto animate-in zoom-in-95 duration-200">
            <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between z-10">
              <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <Building2 className="h-5 w-5 text-red-600" />
                {editingId ? 'Edit Rent Master Record' : 'Add Rent Master Record'}
              </h2>
              <button 
                onClick={() => {
                  setIsModalOpen(false);
                  setEditingId(null);
                  setDocumentFiles([]);
                  setFormData({
                    propertyName: '', tenantName: '', tenantContact: '', ownerName: '', monthlyRent: '', securityDeposit: '', agreementStart: '', agreementEnd: '', rentDueDateStart: '', rentDueDateEnd: '', paymentMode: 'Cash', bankDetails: '', electricity: 'Exclude', electricityAmount: '', electricityStatus: 'Unpaid', maintenance: 'Exclude', remarks: '', document: []
                  });
                }}
                className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="p-6">
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600 uppercase">Property Name</label>
                    <input type="text" name="propertyName" value={formData.propertyName} onChange={handleInputChange} required className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600 uppercase">Tenant Name</label>
                    <input type="text" name="tenantName" value={formData.tenantName} onChange={handleInputChange} required className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600 uppercase">Tenant Contact No.</label>
                    <input type="text" name="tenantContact" value={formData.tenantContact} onChange={handleInputChange} required className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600 uppercase">Owner/Landlord Name</label>
                    <input type="text" name="ownerName" value={formData.ownerName} onChange={handleInputChange} required className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600 uppercase">Monthly Rent (₹)</label>
                    <input type="number" name="monthlyRent" value={formData.monthlyRent} onChange={handleInputChange} required className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600 uppercase">Security Deposit (₹)</label>
                    <input type="number" name="securityDeposit" value={formData.securityDeposit} onChange={handleInputChange} required className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600 uppercase">Agreement Start</label>
                    <input type="date" name="agreementStart" value={formData.agreementStart} onChange={handleInputChange} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600 uppercase">Agreement End</label>
                    <input type="date" name="agreementEnd" value={formData.agreementEnd} onChange={handleInputChange} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600 uppercase">Rent Due Date (Start)</label>
                    <select name="rentDueDateStart" value={formData.rentDueDateStart} onChange={handleInputChange} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 bg-white">
                      <option value="">Select Start Day</option>
                      {Array.from({ length: 31 }, (_, i) => i + 1).map(day => {
                        const suffix = ["th", "st", "nd", "rd"];
                        const v = day % 100;
                        const ord = suffix[(v - 20) % 10] || suffix[v] || suffix[0];
                        return <option key={day} value={`${day}${ord}`}>{`${day}${ord} of month`}</option>;
                      })}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600 uppercase">Rent Due Date (End)</label>
                    <select name="rentDueDateEnd" value={formData.rentDueDateEnd} onChange={handleInputChange} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 bg-white">
                      <option value="">Select End Day</option>
                      {Array.from({ length: 31 }, (_, i) => i + 1).map(day => {
                        const suffix = ["th", "st", "nd", "rd"];
                        const v = day % 100;
                        const ord = suffix[(v - 20) % 10] || suffix[v] || suffix[0];
                        return <option key={day} value={`${day}${ord}`}>{`${day}${ord} of month`}</option>;
                      })}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600 uppercase">Payment Mode</label>
                    <select name="paymentMode" value={formData.paymentMode} onChange={handleInputChange} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 bg-white">
                      <option value="Cash">Cash</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Cheque">Cheque</option>
                      <option value="Online">Online</option>
                    </select>
                  </div>
                  <div className="space-y-1 lg:col-span-2">
                    <label className="text-xs font-semibold text-slate-600 uppercase">Bank Name & Details</label>
                    <input type="text" name="bankDetails" value={formData.bankDetails} onChange={handleInputChange} placeholder="e.g. SBI - A/C 1234567890" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600 uppercase">Electricity Bill (₹ Amount)</label>
                    <input 
                      type="number" 
                      name="electricityAmount" 
                      value={formData.electricityAmount} 
                      onChange={handleInputChange} 
                      placeholder="e.g. 1500" 
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500" 
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600 uppercase">Electricity Bill Status</label>
                    <select 
                      name="electricityStatus" 
                      value={formData.electricityStatus} 
                      onChange={handleInputChange} 
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 bg-white"
                    >
                      <option value="Unpaid">Non Paid (Unpaid)</option>
                      <option value="Paid">Paid</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600 uppercase">Electricity Charges</label>
                    <select name="electricity" value={formData.electricity} onChange={handleInputChange} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 bg-white">
                      <option value="Exclude">Exclude</option>
                      <option value="Include">Include</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600 uppercase">Maintenance</label>
                    <select name="maintenance" value={formData.maintenance} onChange={handleInputChange} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 bg-white">
                      <option value="Exclude">Exclude</option>
                      <option value="Include">Include</option>
                    </select>
                  </div>
                  <div className="space-y-1 lg:col-span-3">
                    <label className="text-xs font-semibold text-slate-600 uppercase">Remarks</label>
                    <input type="text" name="remarks" value={formData.remarks} onChange={handleInputChange} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500" />
                  </div>
                  <div className="space-y-1 lg:col-span-3">
                    <label className="text-xs font-semibold text-slate-600 uppercase">Upload Documents</label>
                    
                    {formData.document && formData.document.length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-2">
                        {formData.document.map((docUrl, idx) => (
                           <div key={idx} className="text-[11px] text-emerald-600 flex items-center gap-1 bg-emerald-50 px-2 py-1 rounded border border-emerald-100">
                             <CheckCircle2 className="h-3 w-3" />
                             Doc {idx + 1}
                             <button type="button" onClick={() => {
                               const newDocs = [...formData.document];
                               newDocs.splice(idx, 1);
                               setFormData(prev => ({ ...prev, document: newDocs }));
                             }} className="text-emerald-700 hover:text-red-500 ml-1">
                               <X className="h-3 w-3" />
                             </button>
                           </div>
                        ))}
                      </div>
                    )}
                    
                    {documentFiles && documentFiles.length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-2">
                        {documentFiles.map((file, idx) => (
                           <div key={idx} className="text-[11px] text-blue-600 flex items-center gap-1 bg-blue-50 px-2 py-1 rounded border border-blue-100">
                             <CheckCircle2 className="h-3 w-3" />
                             <span className="truncate max-w-[120px]">{file.name}</span>
                             <button type="button" onClick={() => {
                               const newFiles = [...documentFiles];
                               newFiles.splice(idx, 1);
                               setDocumentFiles(newFiles);
                             }} className="text-blue-700 hover:text-red-500 ml-1">
                               <X className="h-3 w-3" />
                             </button>
                           </div>
                        ))}
                      </div>
                    )}

                    <div className="relative">
                      <input 
                        type="file" 
                        multiple 
                        id="document-upload"
                        accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" 
                        name="document" 
                        onChange={(e) => {
                          if (e.target.files && e.target.files.length > 0) {
                            const newFiles = Array.from(e.target.files);
                            console.log('FILES SELECTED:', newFiles.map(f => f.name));
                            setDocumentFiles(prev => {
                              const updated = [...prev, ...newFiles];
                              console.log('documentFiles state updated to:', updated.map(f => f.name));
                              return updated;
                            });
                            documentFilesRef.current = [...documentFilesRef.current, ...newFiles];
                            console.log('documentFilesRef updated to:', documentFilesRef.current.map(f => f.name));
                          }
                          e.target.value = null;
                        }} 
                        className="hidden" 
                      />
                      <label 
                        htmlFor="document-upload"
                        className="flex items-center justify-center gap-2 w-full px-3 py-2 border-2 border-dashed border-slate-300 rounded-lg text-sm text-slate-600 hover:bg-slate-50 hover:border-red-400 hover:text-red-600 transition-colors cursor-pointer"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Click to browse and add files</span>
                      </label>
                    </div>
                  </div>
                </div>
                
                <div className="pt-6 mt-6 border-t border-slate-100 flex justify-end gap-3">
                  <button 
                    type="button" 
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isUploading}
                    className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-medium shadow-sm shadow-red-600/20 disabled:opacity-50 flex items-center gap-2"
                  >
                    {isUploading ? <span className="animate-pulse">Uploading...</span> : (editingId ? 'Update Record' : 'Save Record')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* History Modal */}
      {historyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-6xl max-h-[90vh] overflow-y-auto animate-in zoom-in-95 duration-200 flex flex-col">
            <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between z-10 shrink-0">
              <div>
                <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                  <FileText className="h-5 w-5 text-red-600" />
                  Rent History: {selectedRecordForHistory?.propertyName}
                </h2>
                <p className="text-xs text-slate-500 mt-1">Tenant: {selectedRecordForHistory?.tenantName}</p>
              </div>
              <div className="flex items-center gap-3">
                <button 
                  onClick={handleDownloadHistoryPDF}
                  className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors text-sm font-medium"
                  title="Download PDF"
                >
                  <FileText className="h-4 w-4 text-red-500" />
                  <span>PDF</span>
                </button>
                <button 
                  onClick={() => {
                    setHistoryModalOpen(false);
                    setSelectedRecordForHistory(null);
                    setHistoryData([]);
                  }}
                  className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            
            <div className="p-6 flex-1 overflow-hidden flex flex-col">
              {historyLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="w-8 h-8 border-4 border-red-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
              ) : historyData.length === 0 ? (
                <div className="py-12 text-center text-slate-500">
                  No rent history found for this property/tenant.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6 shrink-0">
                    <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col">
                      <div className="flex items-center gap-2 text-slate-500 mb-1">
                        <FileText className="h-4 w-4" />
                        <span className="text-xs font-medium">Total Months</span>
                      </div>
                      <span className="text-xl font-bold text-slate-800">{historyStats.total}</span>
                    </div>
                    <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col">
                      <div className="flex items-center gap-2 text-orange-500 mb-1">
                        <Clock className="h-4 w-4" />
                        <span className="text-xs font-medium">Pending</span>
                      </div>
                      <span className="text-xl font-bold text-slate-800">{historyStats.pending}</span>
                    </div>
                    <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col">
                      <div className="flex items-center gap-2 text-green-500 mb-1">
                        <CheckCircle2 className="h-4 w-4" />
                        <span className="text-xs font-medium">On Time</span>
                      </div>
                      <span className="text-xl font-bold text-slate-800">{historyStats.onTime}</span>
                    </div>
                    <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col">
                      <div className="flex items-center gap-2 text-blue-500 mb-1">
                        <Check className="h-4 w-4" />
                        <span className="text-xs font-medium">Received</span>
                      </div>
                      <span className="text-xl font-bold text-slate-800">{historyStats.done}</span>
                    </div>
                    <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col">
                      <div className="flex items-center gap-2 text-red-500 mb-1">
                        <AlertCircle className="h-4 w-4" />
                        <span className="text-xs font-medium">Delay</span>
                      </div>
                      <span className="text-xl font-bold text-slate-800">{historyStats.delay}</span>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-lg border border-slate-200 flex-1">
                    <table className="w-full text-left border-collapse min-w-[800px]">
                    <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                      <tr>
                        <th className="px-3 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider text-center w-12">#</th>
                        <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Month</th>
                        <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Property</th>
                        <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Tenant</th>
                        <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Rent (₹)</th>
                        <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider text-center">Status</th>
                        <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider text-center">Delay Days</th>
                        <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Due Range</th>
                        <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Received Date</th>
                        <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Payment Mode</th>
                        <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Bank Name & Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {historyData.map((item, index) => (
                        <tr key={item.id} className="hover:bg-slate-50/50">
                          <td className="px-3 py-3 whitespace-nowrap text-xs font-bold text-slate-400 text-center">{index + 1}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-slate-700">
                            {/\d{4}/.test(item.month || '')
                              ? item.month
                              : `${item.month} ${(item.due_date_end || item.due_date_start || item.received_date) ? new Date(item.due_date_end || item.due_date_start || item.received_date).getFullYear() : new Date().getFullYear()}`}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-700">{item.property}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-700">{item.tenant}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-slate-900">₹{item.rent}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-center">
                            {(() => {
                              const s = getRecordStatus(item);
                              const isPaid = s === 'Done' || s === 'Received' || s === 'On Time' || item.received_date;
                              return (
                                <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wider ${
                                  isPaid
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                                    : 'bg-rose-50 text-rose-700 border border-rose-200/80'
                                }`}>
                                  {isPaid ? 'Paid' : 'Non Paid'}
                                </span>
                              );
                            })()}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-center">
                            {getDelayDays(item) > 0 
                              ? <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700">{getDelayDays(item)} days</span>
                              : (getRecordStatus(item) === 'On Time' || getRecordStatus(item) === 'Received')
                                ? <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">On Time</span>
                                : <span className="text-slate-400">-</span>
                            }
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-700">
                            {item.due_date_start && item.due_date_end ? `${formatDate(item.due_date_start)} to ${formatDate(item.due_date_end)}` : '-'}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-700">{formatDate(item.received_date)}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-700">{item.payment_mode}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-700">{item.bank_details || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      {/* ═══════════ AGREEMENT RENEWAL MODAL ═══════════ */}
      {renewalModalOpen && renewalRecord && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-150 animate-in fade-in zoom-in duration-200">
            {/* Header */}
            <div className="px-6 py-4 bg-gradient-to-r from-amber-500 to-amber-600 flex justify-between items-center text-white">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-white/20 rounded-xl backdrop-blur-xs">
                  <RotateCw className="h-5 w-5 text-white animate-spin-reverse" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base tracking-tight">Renew Tenancy Agreement</h3>
                  <p className="text-xs text-amber-100 font-medium">Extend agreement period & sync upcoming rent tracker cycles</p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => { setRenewalModalOpen(false); setRenewalRecord(null); }}
                className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleRenewalSubmit} className="p-6 space-y-4">
              {/* Client Info Banner */}
              <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-slate-800 text-sm">{renewalRecord.propertyName}</div>
                  <div className="text-slate-500 font-medium mt-0.5">Tenant: <span className="font-bold text-slate-700">{renewalRecord.tenantName}</span></div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Current End Date</span>
                  <span className="font-black text-rose-600 text-xs">{formatDate(renewalRecord.agreementEnd)}</span>
                </div>
              </div>

              {/* New Agreement End Date */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 uppercase flex items-center gap-1">
                  <span>New Agreement End Date</span>
                  <span className="text-red-500">*</span>
                </label>
                <input 
                  type="date"
                  value={renewalEndDate}
                  onChange={(e) => setRenewalEndDate(e.target.value)}
                  required
                  min={renewalRecord.agreementEnd || new Date().toISOString().split('T')[0]}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 font-semibold text-slate-800 shadow-2xs"
                />
                <p className="text-[11px] text-slate-500">Select the extended expiration date for this contract.</p>
              </div>

              {/* Monthly Rent */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 uppercase flex items-center gap-1">
                  <span>Monthly Rent (₹)</span>
                  <span className="text-slate-400 font-normal lowercase">(optional rate revision)</span>
                </label>
                <input 
                  type="number"
                  value={renewalMonthlyRent}
                  onChange={(e) => setRenewalMonthlyRent(e.target.value)}
                  placeholder="e.g. 25000"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 font-semibold text-slate-800 shadow-2xs"
                />
              </div>

              {/* Remarks */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 uppercase">Renewal Remarks</label>
                <input 
                  type="text"
                  value={renewalRemarks}
                  onChange={(e) => setRenewalRemarks(e.target.value)}
                  placeholder="e.g. Agreement extended for 1 year with 5% hike"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 shadow-2xs"
                />
              </div>

              {/* Auto generate tracker toggle */}
              <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl flex items-start gap-2.5 cursor-pointer" onClick={() => setRenewalAutoGenerate(!renewalAutoGenerate)}>
                <input 
                  type="checkbox"
                  id="auto-gen"
                  checked={renewalAutoGenerate}
                  onChange={(e) => setRenewalAutoGenerate(e.target.checked)}
                  className="mt-0.5 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                />
                <label htmlFor="auto-gen" className="text-xs text-slate-700 font-medium cursor-pointer">
                  <span className="font-bold text-slate-900 block">Auto-Generate Rent Tracker for Renewal Period</span>
                  Automatically create upcoming monthly payment tracker records up to the new end date.
                </label>
              </div>

              {/* Actions */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => { setRenewalModalOpen(false); setRenewalRecord(null); }}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingRenewal}
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold shadow-md shadow-amber-500/25 transition-all flex items-center gap-1.5 disabled:opacity-50"
                >
                  <RotateCw className={`h-3.5 w-3.5 ${isSubmittingRenewal ? 'animate-spin' : ''}`} />
                  <span>{isSubmittingRenewal ? 'Renewing...' : 'Confirm Renewal'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default RentMaster;
