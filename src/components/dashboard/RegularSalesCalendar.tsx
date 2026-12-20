'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import RimalCard from '@/components/rimal-ui/RimalCard';
import { getDailySalesDetails } from '@/actions/dashboard';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
  Receipt,
  Loader2,
  TrendingUp,
} from 'lucide-react';

export interface DailySaleSummary {
  sales: number;
  orders: number;
  items: number;
}

interface DailyOrderItem {
  id: string;
  invoiceId: string;
  outlet: string;
  amount: number;
  itemCount: number;
  customer: string;
  paymentMethod: string;
  time: string;
}

interface RegularSalesCalendarProps {
  dailySales: Record<string, DailySaleSummary>;
  todayDateKey: string;
  isLoading: boolean;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function parseDateKey(dateKey: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (match) {
    return {
      year: Number(match[1]),
      month: Number(match[2]) - 1,
      day: Number(match[3]),
    };
  }
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth(),
    day: now.getDate(),
  };
}

function formatCompactAmount(amount: number) {
  if (amount >= 1_000_000) {
    const val = amount / 1_000_000;
    return `৳${val >= 10 ? Math.round(val) : val.toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (amount >= 1_000) {
    const val = amount / 1_000;
    return `৳${val >= 100 ? Math.round(val) : val.toFixed(1).replace(/\.0$/, '')}k`;
  }
  return `৳${Math.round(amount)}`;
}

function formatFullDateLabel(dateKey: string) {
  const { year, month, day } = parseDateKey(dateKey);
  const utcDate = new Date(Date.UTC(year, month, day));
  const weekday = WEEKDAYS[utcDate.getUTCDay()];
  return `${weekday}, ${day} ${MONTH_SHORT[month]} ${year}`;
}

function getCurrentBdDateKey() {
  const now = new Date(Date.now() + 6 * 60 * 60 * 1000);
  return `${now.getUTCFullYear()}-${pad2(now.getUTCMonth() + 1)}-${pad2(now.getUTCDate())}`;
}

export default function RegularSalesCalendar({
  dailySales,
  todayDateKey,
  isLoading,
}: RegularSalesCalendarProps) {
  const [clientTodayKey] = useState(getCurrentBdDateKey);
  const effectiveTodayKey = todayDateKey || clientTodayKey;
  const todayParts = useMemo(() => parseDateKey(effectiveTodayKey), [effectiveTodayKey]);

  const [viewOverride, setViewOverride] = useState<{ year: number; month: number } | null>(null);
  const [selectedOverride, setSelectedOverride] = useState<string | null>(null);
  const [dayOrdersCache, setDayOrdersCache] = useState<Record<string, DailyOrderItem[]>>({});
  const [loadingOrders, setLoadingOrders] = useState(false);

  const viewYear = viewOverride?.year ?? todayParts.year;
  const viewMonth = viewOverride?.month ?? todayParts.month;
  const selectedDateKey = selectedOverride ?? effectiveTodayKey;

  const isViewingCurrentMonth = viewYear === todayParts.year && viewMonth === todayParts.month;

  const calendarData = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();

    const cells: Array<{
      dateKey: string;
      day: number;
      sales: number;
      orders: number;
      items: number;
      isToday: boolean;
      isFuture: boolean;
    } | null> = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push(null);
    }

    let monthTotal = 0;
    let monthOrders = 0;
    let activeDays = 0;
    let maxDailySales = 0;
    let bestDay: { day: number; sales: number; dateKey: string } | null = null;

    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`;
      const entry = dailySales[dateKey] || { sales: 0, orders: 0, items: 0 };
      const isToday = dateKey === effectiveTodayKey;
      const isFuture = dateKey > effectiveTodayKey;

      monthTotal += entry.sales;
      monthOrders += entry.orders;
      if (entry.sales > 0 || entry.orders > 0) activeDays += 1;
      if (entry.sales > maxDailySales) {
        maxDailySales = entry.sales;
        bestDay = { day, sales: entry.sales, dateKey };
      }

      cells.push({
        dateKey,
        day,
        sales: entry.sales,
        orders: entry.orders,
        items: entry.items,
        isToday,
        isFuture,
      });
    }

    // Trailing blanks to complete the last week row cleanly
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }

    return {
      cells,
      daysInMonth,
      monthTotal,
      monthOrders,
      activeDays,
      maxDailySales,
      bestDay,
    };
  }, [dailySales, effectiveTodayKey, viewMonth, viewYear]);

  const selectedSummary: DailySaleSummary = dailySales[selectedDateKey] || {
    sales: 0,
    orders: 0,
    items: 0,
  };

  // Load individual order breakdown for the selected day when it has orders
  useEffect(() => {
    if (isLoading || !selectedDateKey) return;
    if (selectedSummary.orders === 0) return;
    if (dayOrdersCache[selectedDateKey]) return;

    let cancelled = false;
    async function loadDayDetails() {
      setLoadingOrders(true);
      const res = await getDailySalesDetails(selectedDateKey);
      if (!cancelled && res.success) {
        setDayOrdersCache((prev) => ({
          ...prev,
          [selectedDateKey]: res.orders || [],
        }));
      }
      if (!cancelled) setLoadingOrders(false);
    }
    loadDayDetails();

    return () => {
      cancelled = true;
    };
  }, [dayOrdersCache, isLoading, selectedDateKey, selectedSummary.orders]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewOverride({ year: viewYear - 1, month: 11 });
    } else {
      setViewOverride({ year: viewYear, month: viewMonth - 1 });
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewOverride({ year: viewYear + 1, month: 0 });
    } else {
      setViewOverride({ year: viewYear, month: viewMonth + 1 });
    }
  };

  const handleJumpToday = () => {
    setViewOverride(null);
    setSelectedOverride(null);
  };

  const getCellIntensityClass = (sales: number, isSelected: boolean) => {
    if (isSelected) {
      return 'bg-[#33040D] text-white shadow-md shadow-[#33040D]/25';
    }
    if (sales <= 0 || calendarData.maxDailySales <= 0) {
      return 'bg-gray-50/80 text-gray-600 hover:bg-gray-100';
    }
    const ratio = sales / calendarData.maxDailySales;
    if (ratio > 0.8) {
      return 'bg-[#33040D]/[0.26] text-[#33040D] hover:bg-[#33040D]/[0.32]';
    }
    if (ratio > 0.55) {
      return 'bg-[#33040D]/[0.18] text-[#33040D] hover:bg-[#33040D]/[0.24]';
    }
    if (ratio > 0.25) {
      return 'bg-[#33040D]/[0.11] text-[#33040D] hover:bg-[#33040D]/[0.17]';
    }
    return 'bg-[#33040D]/[0.05] text-[#33040D] hover:bg-[#33040D]/[0.10]';
  };

  const selectedOrders = dayOrdersCache[selectedDateKey] || [];
  const avgOrderValue =
    selectedSummary.orders > 0 ? Math.round(selectedSummary.sales / selectedSummary.orders) : 0;

  return (
    <div className="animate-on-load">
      {/* Section Header */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-[20px] font-bold text-gray-900">Regular Sales</h2>
        <span className="text-[12px] font-bold bg-[#33040D] text-white px-3 py-1.5 rounded-full shadow-sm flex items-center gap-1.5">
          <CalendarDays className="w-3.5 h-3.5" />
          Daily Calendar
        </span>
      </div>

      <RimalCard className="!p-5 sm:!p-6">
        {/* Month Navigation Header */}
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="min-w-0">
            <h3 className="text-[16px] sm:text-[17px] font-extrabold text-gray-900 truncate">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </h3>
            <p className="text-[11px] font-medium text-gray-400 mt-0.5">
              {isLoading
                ? 'Loading daily records...'
                : `${calendarData.activeDays} active ${calendarData.activeDays === 1 ? 'day' : 'days'} • ${calendarData.monthOrders} orders`}
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            {!isViewingCurrentMonth && (
              <button
                type="button"
                onClick={handleJumpToday}
                className="text-[11px] font-bold text-[#33040D] bg-[#33040D]/[0.07] hover:bg-[#33040D]/[0.13] px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
              >
                Today
              </button>
            )}
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Previous month"
              className="w-8 h-8 rounded-lg border border-gray-200 flex items-center justify-center text-gray-600 hover:text-[#33040D] hover:border-[#33040D]/30 hover:bg-[#33040D]/[0.04] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Next month"
              className="w-8 h-8 rounded-lg border border-gray-200 flex items-center justify-center text-gray-600 hover:text-[#33040D] hover:border-[#33040D]/30 hover:bg-[#33040D]/[0.04] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Compact Month Summary Strip */}
        <div className="grid grid-cols-2 gap-2.5 mb-5">
          <div className="rounded-xl bg-gray-50/90 border border-gray-100 px-3 py-2.5">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Month Total</p>
            <p className="text-[15px] font-black text-[#33040D] mt-0.5 tabular-nums">
              {isLoading ? '...' : `৳ ${calendarData.monthTotal.toLocaleString()}`}
            </p>
          </div>
          <div className="rounded-xl bg-gray-50/90 border border-gray-100 px-3 py-2.5">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-emerald-600" />
              Best Day
            </p>
            <p className="text-[15px] font-black text-gray-900 mt-0.5 tabular-nums truncate">
              {isLoading
                ? '...'
                : calendarData.bestDay
                  ? `৳ ${calendarData.bestDay.sales.toLocaleString()}`
                  : '৳ 0'}
            </p>
            {!isLoading && calendarData.bestDay && (
              <p className="text-[10px] font-semibold text-gray-400 -mt-0.5">
                {calendarData.bestDay.day} {MONTH_SHORT[viewMonth]}
              </p>
            )}
          </div>
        </div>

        {/* Weekday Labels */}
        <div className="grid grid-cols-7 gap-1 mb-1.5">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="text-center text-[10px] font-bold text-gray-400 uppercase tracking-wide py-1"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Grid */}
        {isLoading ? (
          <div className="grid grid-cols-7 gap-1 animate-pulse">
            {Array.from({ length: 35 }).map((_, i) => (
              <div key={i} className="h-12 rounded-xl bg-gray-100" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-1">
            {calendarData.cells.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="h-12 sm:h-[52px]" />;
              }

              const isSelected = cell.dateKey === selectedDateKey;
              const tooltipText =
                cell.orders > 0
                  ? `${formatFullDateLabel(cell.dateKey)}: ৳${cell.sales.toLocaleString()} (${cell.orders} ${cell.orders === 1 ? 'order' : 'orders'})`
                  : `${formatFullDateLabel(cell.dateKey)}: No sales`;

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  title={tooltipText}
                  onClick={() => setSelectedOverride(cell.dateKey)}
                  className={`relative h-12 sm:h-[52px] rounded-xl flex flex-col items-center justify-center gap-0.5 px-0.5 transition-all cursor-pointer ${getCellIntensityClass(
                    cell.sales,
                    isSelected
                  )} ${
                    cell.isToday && !isSelected
                      ? 'ring-2 ring-[#33040D]/55 ring-offset-1'
                      : ''
                  } ${cell.isFuture && !isSelected ? 'opacity-40' : ''}`}
                >
                  <span
                    className={`text-[11px] font-bold leading-none tabular-nums ${
                      isSelected ? 'text-white' : cell.isToday ? 'text-[#33040D]' : ''
                    }`}
                  >
                    {cell.day}
                  </span>

                  {cell.sales > 0 ? (
                    <span
                      className={`text-[8.5px] sm:text-[9px] font-extrabold leading-none tracking-tight tabular-nums ${
                        isSelected ? 'text-white/95' : 'text-[#33040D]'
                      }`}
                    >
                      {formatCompactAmount(cell.sales)}
                    </span>
                  ) : (
                    <span
                      className={`w-1 h-1 rounded-full ${
                        isSelected ? 'bg-white/40' : 'bg-transparent'
                      }`}
                    />
                  )}

                  {cell.isToday && !isSelected && (
                    <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#33040D]" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Intensity Legend */}
        <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-gray-100">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold text-gray-400">
            <span>Less</span>
            <span className="w-2.5 h-2.5 rounded-sm bg-gray-100 border border-gray-200/70" />
            <span className="w-2.5 h-2.5 rounded-sm bg-[#33040D]/[0.08]" />
            <span className="w-2.5 h-2.5 rounded-sm bg-[#33040D]/[0.18]" />
            <span className="w-2.5 h-2.5 rounded-sm bg-[#33040D]/[0.28]" />
            <span>More</span>
          </div>
          <span className="text-[10px] font-medium text-gray-400">Tap a date for details</span>
        </div>

        {/* Selected Day Details */}
        <div className="mt-4 pt-4 border-t border-gray-100">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <p className="text-[13px] font-bold text-gray-900">
                  {formatFullDateLabel(selectedDateKey)}
                </p>
                {selectedDateKey === effectiveTodayKey && (
                  <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-full bg-[#33040D] text-white">
                    Today
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <span className="text-[11px] font-semibold text-gray-500 flex items-center gap-1">
                  <Receipt className="w-3 h-3 text-gray-400" />
                  {selectedSummary.orders} {selectedSummary.orders === 1 ? 'order' : 'orders'}
                </span>
                <span className="text-gray-300">•</span>
                <span className="text-[11px] font-semibold text-gray-500 flex items-center gap-1">
                  <ShoppingBag className="w-3 h-3 text-gray-400" />
                  {selectedSummary.items} {selectedSummary.items === 1 ? 'item' : 'items'}
                </span>
                {selectedSummary.orders > 0 && (
                  <>
                    <span className="text-gray-300">•</span>
                    <span className="text-[11px] font-semibold text-gray-500">
                      Avg ৳{avgOrderValue.toLocaleString()}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="text-right flex-shrink-0">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Daily Sale</p>
              <p className="text-[18px] font-black text-[#33040D] tabular-nums leading-tight">
                {isLoading ? '...' : `৳ ${selectedSummary.sales.toLocaleString()}`}
              </p>
            </div>
          </div>

          {selectedSummary.orders > 0 ? (
            loadingOrders && !dayOrdersCache[selectedDateKey] ? (
              <div className="py-5 flex items-center justify-center gap-2 text-[12px] font-medium text-gray-400 bg-gray-50/70 rounded-xl">
                <Loader2 className="w-4 h-4 animate-spin text-[#33040D]" />
                Loading day orders...
              </div>
            ) : (
              <div className="space-y-1.5 max-h-[190px] overflow-y-auto pr-1">
                {selectedOrders.map((order) => (
                  <div
                    key={order.id}
                    className="flex items-center justify-between gap-2 bg-gray-50/80 hover:bg-gray-100/80 transition-colors rounded-xl px-3 py-2 border border-gray-100"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[12px] font-bold text-gray-900 truncate">
                          {order.invoiceId}
                        </span>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex-shrink-0">
                          {order.paymentMethod}
                        </span>
                      </div>
                      <p className="text-[10px] font-medium text-gray-500 truncate mt-0.5">
                        {order.customer} • {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'}
                        {order.time
                          ? ` • ${new Date(order.time).toLocaleTimeString('en-US', {
                              hour: '2-digit',
                              minute: '2-digit',
                              timeZone: 'Asia/Dhaka',
                            })}`
                          : ''}
                      </p>
                    </div>
                    <span className="text-[12px] font-extrabold text-[#33040D] tabular-nums flex-shrink-0">
                      ৳ {order.amount.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="py-4 px-3 rounded-xl bg-gray-50/70 border border-dashed border-gray-200 text-center">
              <p className="text-[12px] font-medium text-gray-400">
                No completed sales recorded on this date.
              </p>
            </div>
          )}

          <div className="mt-3 text-right">
            <Link
              href="/sales"
              className="text-[11px] font-bold text-[#33040D] hover:underline"
            >
              View Full Sales History &rarr;
            </Link>
          </div>
        </div>
      </RimalCard>
    </div>
  );
}
