'use client';

import React, { useEffect, useMemo, useState } from 'react';
import RimalCard from '@/components/rimal-ui/RimalCard';
import {
  createDueReminder,
  deleteDueReminder,
  DueReminderDTO,
  getDueReminders,
  getSelectableSalesForDue,
  SelectableSaleDTO,
  setDueReminderStatus,
  updateDueReminder,
} from '@/actions/dues';
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { toast } from 'react-hot-toast';

export interface PreselectedSaleForDue {
  id: string;
  invoiceId: string;
  customerName: string;
  customerPhone?: string;
  amount: number;
}

interface DuePaymentsSectionProps {
  preselectedSale?: PreselectedSaleForDue | null;
  onClearPreselected?: () => void;
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDueDateLabel(dateKey: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return dateKey;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return `${day} ${MONTH_SHORT[month] || ''} ${year}`;
}

function getCurrentBdDateKey() {
  const now = new Date(Date.now() + 6 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}`;
}

export default function DuePaymentsSection({
  preselectedSale,
  onClearPreselected,
}: DuePaymentsSectionProps) {
  const [clientTodayKey] = useState(getCurrentBdDateKey);
  const [todayKey, setTodayKey] = useState(clientTodayKey);
  const [dues, setDues] = useState<DueReminderDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'PENDING' | 'CLEARED' | 'ALL'>('PENDING');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Add / Edit Due Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDue, setEditingDue] = useState<DueReminderDTO | null>(null);
  const [availableSales, setAvailableSales] = useState<SelectableSaleDTO[]>([]);
  const [loadingSales, setLoadingSales] = useState(false);
  const [saleSearch, setSaleSearch] = useState('');
  const [selectedSaleIds, setSelectedSaleIds] = useState<string[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [dueDate, setDueDate] = useState(clientTodayKey);
  const [customAmount, setCustomAmount] = useState('');
  const [amountEdited, setAmountEdited] = useState(false);
  const [note, setNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const loadDues = async () => {
    const res = await getDueReminders();
    if (res.success) {
      setDues(res.dues);
      if (res.todayKey) setTodayKey(res.todayKey);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await getDueReminders();
      if (!active) return;
      if (res.success) {
        setDues(res.dues);
        if (res.todayKey) setTodayKey(res.todayKey);
      }
      setIsLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  const loadSalesList = async (query = '') => {
    setLoadingSales(true);
    const res = await getSelectableSalesForDue(query);
    if (res.success) {
      setAvailableSales(res.sales);
    }
    setLoadingSales(false);
  };

  const openAddModal = (initialSale?: PreselectedSaleForDue | null) => {
    setEditingDue(null);
    setSaleSearch('');
    setNote('');
    setDueDate(todayKey);
    setAmountEdited(false);

    if (initialSale) {
      setSelectedSaleIds([initialSale.id]);
      setCustomerName(
        initialSale.customerName && initialSale.customerName !== 'Walk-in Customer'
          ? initialSale.customerName
          : ''
      );
      setCustomerPhone(initialSale.customerPhone || '');
      setCustomAmount(String(initialSale.amount || 0));
    } else {
      setSelectedSaleIds([]);
      setCustomerName('');
      setCustomerPhone('');
      setCustomAmount('');
    }

    setIsModalOpen(true);
    loadSalesList('');
  };

  const openEditModal = (due: DueReminderDTO) => {
    setEditingDue(due);
    setSaleSearch('');
    setSelectedSaleIds(due.sales.map((s) => s.saleId));
    setCustomerName(due.customerName || '');
    setCustomerPhone(due.customerPhone || '');
    setDueDate(due.dueDate || todayKey);
    setCustomAmount(String(due.totalAmount ?? 0));
    setAmountEdited(true);
    setNote(due.note || '');
    setIsModalOpen(true);
    loadSalesList('');
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingDue(null);
  };

  // Support quick "Mark Due" click from Recent Movement rows
  useEffect(() => {
    if (!preselectedSale) return;
    const t = setTimeout(() => {
      openAddModal(preselectedSale);
      onClearPreselected?.();
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectedSale]);

  // Debounced sales search inside modal
  useEffect(() => {
    if (!isModalOpen) return;
    const timer = setTimeout(() => {
      loadSalesList(saleSearch);
    }, 250);
    return () => clearTimeout(timer);
  }, [isModalOpen, saleSearch]);

  // Combine fetched sales with any linked snapshots from the due currently being edited
  // so older linked sales remain visible and selectable even if outside the recent 120 query.
  const modalSalesList = useMemo(() => {
    if (!editingDue || saleSearch.trim().length > 0) return availableSales;
    const seen = new Set(availableSales.map((s) => s.id));
    const pinned: SelectableSaleDTO[] = editingDue.sales
      .filter((s) => !seen.has(s.saleId))
      .map((s) => ({
        id: s.saleId,
        invoiceId: s.invoiceId,
        customerName: editingDue.customerName,
        customerPhone: editingDue.customerPhone,
        amount: s.amount,
        paymentMethod: 'SAVED',
        itemCount: 1,
        createdAt: s.saleDate || '',
      }));
    return pinned.length > 0 ? [...pinned, ...availableSales] : availableSales;
  }, [availableSales, editingDue, saleSearch]);

  const saleAmountMap = useMemo(() => {
    const map = new Map<string, number>();
    if (editingDue) {
      for (const s of editingDue.sales) {
        map.set(s.saleId, s.amount);
      }
    }
    for (const s of availableSales) {
      map.set(s.id, s.amount);
    }
    return map;
  }, [availableSales, editingDue]);

  const toggleSaleSelection = (sale: SelectableSaleDTO) => {
    setSelectedSaleIds((prev) => {
      const exists = prev.includes(sale.id);
      const next = exists ? prev.filter((id) => id !== sale.id) : [...prev, sale.id];

      // Auto-sum selected sales unless user manually edited the due amount
      if (!amountEdited) {
        const nextTotal = next.reduce((sum, id) => sum + (saleAmountMap.get(id) ?? 0), 0);
        setCustomAmount(next.length > 0 ? String(nextTotal) : '');
      }

      // Auto-fill customer name/phone when picking the first sale
      if (!exists && !customerName.trim() && sale.customerName && sale.customerName !== 'Walk-in Customer') {
        setCustomerName(sale.customerName);
      }
      if (!exists && !customerPhone.trim() && sale.customerPhone) {
        setCustomerPhone(sale.customerPhone);
      }

      return next;
    });
  };

  const selectedSum = useMemo(() => {
    return selectedSaleIds.reduce((sum, id) => sum + (saleAmountMap.get(id) ?? 0), 0);
  }, [saleAmountMap, selectedSaleIds]);

  const handleSaveDue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedSaleIds.length === 0) {
      toast.error('Please select at least one sale');
      return;
    }
    if (!customerName.trim()) {
      toast.error('Please enter customer name');
      return;
    }
    if (!dueDate) {
      toast.error('Please select a due date');
      return;
    }

    const parsedAmount = customAmount.trim() !== '' ? Number(customAmount) : undefined;
    if (parsedAmount !== undefined && (Number.isNaN(parsedAmount) || parsedAmount < 0)) {
      toast.error('Please enter a valid due amount');
      return;
    }

    setIsSaving(true);
    if (editingDue) {
      const res = await updateDueReminder(editingDue.id, {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        saleIds: selectedSaleIds,
        dueDate,
        totalAmount: parsedAmount ?? selectedSum,
        note: note.trim(),
      });
      setIsSaving(false);

      if (res.success && res.due) {
        toast.success('Due reminder updated (sales totals unaffected)');
        closeModal();
        setDues((prev) => prev.map((d) => (d.id === res.due!.id ? res.due! : d)));
      } else {
        toast.error(res.error || 'Failed to update due reminder');
      }
      return;
    }

    const res = await createDueReminder({
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      saleIds: selectedSaleIds,
      dueDate,
      totalAmount: parsedAmount,
      note: note.trim(),
    });
    setIsSaving(false);

    if (res.success && res.due) {
      toast.success('Due reminder added (sales totals unaffected)');
      closeModal();
      await loadDues();
    } else {
      toast.error(res.error || 'Failed to add due reminder');
    }
  };

  const handleToggleStatus = async (due: DueReminderDTO, nextStatus: 'PENDING' | 'CLEARED') => {
    setBusyId(due.id);
    const res = await setDueReminderStatus(due.id, nextStatus);
    setBusyId(null);

    if (res.success && res.due) {
      setDues((prev) => prev.map((d) => (d.id === due.id ? res.due! : d)));
      toast.success(
        nextStatus === 'CLEARED' ? `Payment cleared for ${due.customerName}` : 'Moved back to pending'
      );
    } else {
      toast.error(res.error || 'Failed to update due status');
    }
  };

  const handleDelete = async (due: DueReminderDTO) => {
    setBusyId(due.id);
    const res = await deleteDueReminder(due.id);
    setBusyId(null);

    if (res.success) {
      setDues((prev) => prev.filter((d) => d.id !== due.id));
      toast.success('Due reminder removed');
    } else {
      toast.error(res.error || 'Failed to delete reminder');
    }
  };

  const stats = useMemo(() => {
    let pendingAmount = 0;
    let pendingCount = 0;
    let overdueCount = 0;
    let clearedAmount = 0;
    let clearedCount = 0;

    for (const d of dues) {
      if (d.status === 'PENDING') {
        pendingCount += 1;
        pendingAmount += d.totalAmount;
        if (d.dueDate < todayKey) overdueCount += 1;
      } else {
        clearedCount += 1;
        clearedAmount += d.totalAmount;
      }
    }
    return { pendingAmount, pendingCount, overdueCount, clearedAmount, clearedCount };
  }, [dues, todayKey]);

  const filteredDues = useMemo(() => {
    const list =
      statusFilter === 'ALL' ? dues : dues.filter((d) => d.status === statusFilter);
    return [...list].sort((a, b) => {
      if (a.status !== b.status) return a.status === 'PENDING' ? -1 : 1;
      return a.dueDate.localeCompare(b.dueDate);
    });
  }, [dues, statusFilter]);

  return (
    <div className="animate-on-load">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="text-[20px] font-bold text-gray-900 flex items-center gap-2">
            Due Reminders <span className="text-lg">⏰</span>
          </h2>
          <p className="text-[12px] text-gray-500 font-medium mt-0.5">
            Track unpaid customer sales & due dates — does not affect sales calculations
          </p>
        </div>

        <button
          type="button"
          onClick={() => openAddModal(null)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#33040D] text-white rounded-full text-[12px] font-bold shadow-[0_6px_16px_rgba(51,4,13,0.22)] hover:shadow-[0_8px_22px_rgba(51,4,13,0.3)] hover:-translate-y-0.5 transition-all cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Due
        </button>
      </div>

      <RimalCard className="!p-5 sm:!p-6">
        {/* Summary Strip */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 mb-5">
          <div className="rounded-xl bg-[#33040D]/[0.04] border border-[#33040D]/15 px-3 py-2.5">
            <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Pending Due</p>
            <p className="text-[15px] sm:text-[18px] font-black text-[#33040D] tabular-nums mt-0.5 truncate">
              {isLoading ? '...' : `৳ ${stats.pendingAmount.toLocaleString()}`}
            </p>
            <p className="text-[10px] font-semibold text-gray-500 mt-0.5">
              {stats.pendingCount} {stats.pendingCount === 1 ? 'reminder' : 'reminders'}
            </p>
          </div>

          <div
            className={`rounded-xl border px-3 py-2.5 ${
              stats.overdueCount > 0
                ? 'bg-red-50 border-red-200/80'
                : 'bg-gray-50/80 border-gray-100'
            }`}
          >
            <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Overdue</p>
            <p
              className={`text-[15px] sm:text-[18px] font-black tabular-nums mt-0.5 ${
                stats.overdueCount > 0 ? 'text-red-600' : 'text-gray-400'
              }`}
            >
              {isLoading ? '...' : stats.overdueCount}
            </p>
            <p className="text-[10px] font-semibold text-gray-500 mt-0.5">Past due date</p>
          </div>

          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/70 px-3 py-2.5">
            <p className="text-[10px] font-bold text-emerald-700/80 uppercase tracking-wider">Cleared</p>
            <p className="text-[15px] sm:text-[18px] font-black text-emerald-700 tabular-nums mt-0.5 truncate">
              {isLoading ? '...' : `৳ ${stats.clearedAmount.toLocaleString()}`}
            </p>
            <p className="text-[10px] font-semibold text-emerald-700/70 mt-0.5">
              {stats.clearedCount} paid
            </p>
          </div>
        </div>

        {/* Status Filter Pills */}
        <div className="flex items-center gap-1.5 bg-gray-100 p-1 rounded-full w-fit mb-4">
          {(['PENDING', 'CLEARED', 'ALL'] as const).map((tab) => {
            const label =
              tab === 'PENDING'
                ? `Pending (${stats.pendingCount})`
                : tab === 'CLEARED'
                  ? `Cleared (${stats.clearedCount})`
                  : `All (${dues.length})`;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                  statusFilter === tab
                    ? 'bg-[#33040D] text-white shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Due List */}
        {isLoading ? (
          <div className="py-10 flex flex-col items-center justify-center text-gray-400">
            <Loader2 className="w-6 h-6 animate-spin text-[#33040D] mb-2" />
            <p className="text-[12px] font-medium">Loading due reminders...</p>
          </div>
        ) : filteredDues.length === 0 ? (
          <div className="py-10 px-4 text-center rounded-2xl bg-gray-50/70 border border-dashed border-gray-200">
            <CalendarClock className="w-9 h-9 text-gray-300 mx-auto mb-2.5" />
            <p className="text-[14px] font-bold text-gray-800">
              {statusFilter === 'PENDING'
                ? 'No Pending Due Reminders'
                : statusFilter === 'CLEARED'
                  ? 'No Cleared Payments Yet'
                  : 'No Due Reminders Recorded'}
            </p>
            <p className="text-[12px] text-gray-400 mt-1 max-w-sm mx-auto">
              Select one or multiple sales and assign a customer & due date to keep track without changing sales reports.
            </p>
            {statusFilter === 'PENDING' && (
              <button
                type="button"
                onClick={() => openAddModal(null)}
                className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-bold text-[#33040D] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add your first due reminder
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredDues.map((due) => {
              const isCleared = due.status === 'CLEARED';
              const isOverdue = !isCleared && due.dueDate < todayKey;
              const isDueToday = !isCleared && due.dueDate === todayKey;
              const isBusy = busyId === due.id;

              return (
                <div
                  key={due.id}
                  className={`rounded-2xl p-4 border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isCleared
                      ? 'bg-emerald-50/35 border-emerald-200/60'
                      : isOverdue
                        ? 'bg-red-50/40 border-red-200/80'
                        : isDueToday
                          ? 'bg-amber-50/40 border-amber-200/80'
                          : 'bg-white border-gray-150 hover:border-gray-200 shadow-[0_2px_10px_rgba(0,0,0,0.025)]'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    {/* Customer & Status Badge */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[14px] font-bold text-gray-900 flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-[#33040D]" />
                        {due.customerName}
                      </span>

                      {due.customerPhone && (
                        <span className="text-[11px] font-medium text-gray-500 flex items-center gap-1">
                          <Phone className="w-3 h-3 text-gray-400" />
                          {due.customerPhone}
                        </span>
                      )}

                      {isCleared ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Cleared
                        </span>
                      ) : isOverdue ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" /> Overdue • {formatDueDateLabel(due.dueDate)}
                        </span>
                      ) : isDueToday ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> Due Today
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#33040D]/[0.07] text-[#33040D] flex items-center gap-1">
                          <CalendarClock className="w-3 h-3" /> Due {formatDueDateLabel(due.dueDate)}
                        </span>
                      )}
                    </div>

                    {/* Linked Invoices */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {due.sales.map((s) => (
                        <span
                          key={s.saleId}
                          className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 border border-gray-200/70"
                        >
                          {s.invoiceId} • ৳{s.amount.toLocaleString()}
                        </span>
                      ))}
                    </div>

                    {/* Note or Cleared timestamp */}
                    {(due.note || (isCleared && due.clearedAt)) && (
                      <p className="text-[11px] text-gray-500">
                        {due.note}
                        {due.note && isCleared && due.clearedAt ? ' • ' : ''}
                        {isCleared && due.clearedAt
                          ? `Cleared on ${new Date(due.clearedAt).toLocaleDateString('en-GB', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                              timeZone: 'Asia/Dhaka',
                            })}`
                          : ''}
                      </p>
                    )}
                  </div>

                  {/* Amount & Actions */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100">
                    <p
                      className={`text-[16px] font-black tabular-nums ${
                        isCleared ? 'text-emerald-700 line-through decoration-emerald-400/70' : 'text-[#33040D]'
                      }`}
                    >
                      ৳ {due.totalAmount.toLocaleString()}
                    </p>

                    <div className="flex items-center gap-1.5">
                      {isCleared ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleStatus(due, 'PENDING')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-[11px] font-bold text-gray-600 hover:text-[#33040D] hover:border-[#33040D]/30 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Reopen
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleStatus(due, 'CLEARED')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Check className="w-3 h-3" strokeWidth={2.8} />
                          )}
                          Payment Clear
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openEditModal(due)}
                        aria-label="Edit due reminder"
                        title="Edit amount & details"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 text-[11px] font-bold text-gray-600 hover:text-[#33040D] hover:border-[#33040D]/30 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(due)}
                        aria-label="Delete due reminder"
                        className="p-1.5 rounded-lg bg-white border border-gray-200 text-gray-400 hover:text-red-500 hover:border-red-300 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </RimalCard>

      {/* Add / Edit Due Reminder Modal (Multi-Select Sales) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-[560px] max-h-[90vh] overflow-hidden shadow-2xl flex flex-col">
            {/* Modal Header */}
            <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="text-[18px] font-black text-gray-900">
                  {editingDue ? 'Edit Due Reminder' : 'Add Due Reminder'}
                </h3>
                <p className="text-[11px] font-medium text-gray-500 mt-0.5">
                  {editingDue
                    ? 'Update due price, customer, date, note, or linked sales'
                    : 'Select one or multiple sales • Does not affect any sales report or total'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 hover:text-gray-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDue} className="overflow-y-auto px-6 py-5 space-y-4">
              {/* Step 1: Multi-select Sales */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[12px] font-bold text-gray-800">
                    1. Select Sales ({selectedSaleIds.length} selected)
                  </label>
                  {selectedSaleIds.length > 0 && (
                    <span className="text-[11px] font-bold text-[#33040D]">
                      Selected Total: ৳{selectedSum.toLocaleString()}
                    </span>
                  )}
                </div>

                <div className="relative mb-2">
                  <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={saleSearch}
                    onChange={(e) => setSaleSearch(e.target.value)}
                    placeholder="Search invoice ID, customer name, or phone..."
                    className="w-full pl-9 pr-3 py-2 text-[12px] border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-[#33040D]/15 focus:border-[#33040D]"
                  />
                </div>

                <div className="border border-gray-200 rounded-xl max-h-48 overflow-y-auto divide-y divide-gray-100 bg-gray-50/40">
                  {loadingSales ? (
                    <div className="py-6 flex items-center justify-center gap-2 text-[12px] text-gray-400">
                      <Loader2 className="w-4 h-4 animate-spin text-[#33040D]" /> Loading sales...
                    </div>
                  ) : modalSalesList.length === 0 ? (
                    <div className="py-6 text-center text-[12px] text-gray-400">
                      No matching sales found.
                    </div>
                  ) : (
                    modalSalesList.map((sale) => {
                      const checked = selectedSaleIds.includes(sale.id);
                      return (
                        <button
                          key={sale.id}
                          type="button"
                          onClick={() => toggleSaleSelection(sale)}
                          className={`w-full px-3 py-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                            checked ? 'bg-[#33040D]/[0.06]' : 'hover:bg-white'
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border transition-colors ${
                              checked
                                ? 'bg-[#33040D] border-[#33040D] text-white'
                                : 'border-gray-300 bg-white'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" strokeWidth={3} />}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[12px] font-bold text-gray-900 truncate">
                                {sale.invoiceId}
                              </span>
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">
                                {sale.paymentMethod}
                              </span>
                            </div>
                            <p className="text-[10px] text-gray-500 truncate mt-0.5">
                              {sale.customerName}
                              {sale.customerPhone ? ` • ${sale.customerPhone}` : ''}
                              {sale.createdAt
                                ? ` • ${new Date(sale.createdAt).toLocaleDateString('en-GB', {
                                    day: 'numeric',
                                    month: 'short',
                                    timeZone: 'Asia/Dhaka',
                                  })}`
                                : ''}
                            </p>
                          </div>

                          <span className="text-[12px] font-extrabold text-[#33040D] tabular-nums shrink-0">
                            ৳{sale.amount.toLocaleString()}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Step 2: Customer Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Rahim Ahmed"
                    className="w-full px-3 py-2 text-[13px] border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-[#33040D]/15 focus:border-[#33040D]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="e.g. 017XXXXXXXX"
                    className="w-full px-3 py-2 text-[13px] border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-[#33040D]/15 focus:border-[#33040D]"
                  />
                </div>
              </div>

              {/* Step 3: Due Date & Amount */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">
                    Due Date (Reminder) *
                  </label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-[13px] border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-[#33040D]/15 focus:border-[#33040D]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">
                    Due Amount (৳)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={customAmount}
                    onChange={(e) => {
                      setAmountEdited(true);
                      setCustomAmount(e.target.value);
                    }}
                    placeholder={selectedSum > 0 ? String(selectedSum) : '0'}
                    className="w-full px-3 py-2 text-[13px] font-bold text-[#33040D] border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-[#33040D]/15 focus:border-[#33040D]"
                  />
                  {selectedSaleIds.length > 0 && Number(customAmount || 0) !== selectedSum && (
                    <button
                      type="button"
                      onClick={() => {
                        setAmountEdited(false);
                        setCustomAmount(String(selectedSum));
                      }}
                      className="text-[10px] font-bold text-[#33040D] hover:underline mt-1 cursor-pointer"
                    >
                      Use selected sales total (৳{selectedSum.toLocaleString()})
                    </button>
                  )}
                </div>
              </div>

              {/* Step 4: Note */}
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">
                  Reminder Note (Optional)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Will pay via bKash after salary..."
                  className="w-full px-3 py-2 text-[13px] border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-[#33040D]/15 focus:border-[#33040D]"
                />
              </div>

              {/* Reminder Safety Banner */}
              <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 px-3 py-2 text-[11px] font-medium text-amber-900">
                Reminder only: saving or clearing this due entry will <strong>never</strong> change your daily, monthly, or total sales numbers.
              </div>

              {/* Buttons */}
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={closeModal}
                  className="flex-1 py-2.5 rounded-xl bg-gray-100 text-gray-700 text-[13px] font-bold hover:bg-gray-200 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-2.5 rounded-xl bg-[#33040D] text-white text-[13px] font-bold shadow-[0_6px_16px_rgba(51,4,13,0.22)] hover:opacity-95 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : editingDue ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                  {isSaving
                    ? 'Saving...'
                    : editingDue
                      ? 'Update Due Reminder'
                      : 'Save Due Reminder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
