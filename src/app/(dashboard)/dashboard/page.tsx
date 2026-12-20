'use client';

import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import RimalCard from '@/components/rimal-ui/RimalCard';
import RimalTopBar from '@/components/rimal-ui/RimalTopBar';
import RegularSalesCalendar, { DailySaleSummary } from '@/components/dashboard/RegularSalesCalendar';
import DuePaymentsSection, { PreselectedSaleForDue } from '@/components/dashboard/DuePaymentsSection';
import { Package, Warehouse, Store, AlertTriangle, Banknote, ShoppingCart, ArrowRightLeft, CreditCard, Box, TrendingUp, Search, Plus, Filter, Download, LogOut, Users, Calendar } from 'lucide-react';
import Link from 'next/link';
import { getDashboardStats } from '@/actions/dashboard';

export default function DashboardPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dynStats, setDynStats] = React.useState({
    todaySales: 0,
    todayOrders: 0,
    currentMonthSales: 0,
    currentMonthOrders: 0,
    currentMonthName: '',
    currentMonthShort: '',
    currentYear: new Date().getFullYear(),
    totalRevenue: 0,
    totalOrders: 0,
    pendingTransfers: 0,
    products: 0,
    outlets: 0,
    users: 0,
    totalStock: 0,
    lowStockCount: 0,
    recentMovements: [] as any[],
    weeklyTrend: [] as any[],
    dailySales: {} as Record<string, DailySaleSummary>,
    todayDateKey: '',
    last12Months: [] as any[],
    availableYears: [] as number[],
    monthlyByYear: {} as Record<number, any[]>
  });
  const [monthlyView, setMonthlyView] = React.useState<'rolling' | number>('rolling');
  const [preselectedDueSale, setPreselectedDueSale] = React.useState<PreselectedSaleForDue | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    async function loadStats() {
      const res = await getDashboardStats();
      if (res.success && res.stats) {
        setDynStats(res.stats);
      }
      setIsLoading(false);
    }
    loadStats();
  }, []);

  useEffect(() => {
    if (!containerRef.current || isLoading) return;
    const elements = containerRef.current.querySelectorAll('.animate-on-load');
    
    gsap.fromTo(
      elements,
      { y: 50, opacity: 0 },
      { 
        y: 0, 
        opacity: 1, 
        stagger: 0.08, 
        duration: 0.9, 
        ease: 'power4.out',
        delay: 0.1
      }
    );
  }, [isLoading]);

  return (
    <div ref={containerRef} className="max-w-[1600px] mx-auto pb-16 font-sans">
      {/* Header Area */}
      <RimalTopBar 
        title="Inventory Overview" 
        subtitle="Welcome to Rimal Dashboard" 
        emoji="🔥" 
      />

      {/* Mini Stats (Top Row) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6 mb-8 sm:mb-12">
        <Link href="/sales" className="block">
          <RimalCard className="animate-on-load hover:-translate-y-1 hover:shadow-[0_15px_40px_-10px_rgba(0,0,0,0.08)] cursor-pointer flex flex-col items-center justify-center text-center py-6 sm:py-8 h-full transition-all">
            <div className="w-12 sm:w-14 h-12 sm:h-14 rounded-full flex items-center justify-center bg-[#33040D]/5 text-[#33040D] mb-3 sm:mb-4">
              <Banknote className="w-5 sm:w-6 h-5 sm:h-6" strokeWidth={2.5} />
            </div>
            <p className="text-[13px] sm:text-[14px] font-bold text-gray-900 mb-0.5 sm:mb-1">Today's Sales</p>
            <h3 className="text-[15px] sm:text-[17px] font-black text-[#33040D]">
              {isLoading ? '...' : `৳ ${dynStats.todaySales.toLocaleString()}`}
            </h3>
          </RimalCard>
        </Link>

        <Link href="/sales" className="block">
          <RimalCard className="animate-on-load hover:-translate-y-1 hover:shadow-[0_15px_40px_-10px_rgba(0,0,0,0.08)] cursor-pointer flex flex-col items-center justify-center text-center py-6 sm:py-8 h-full transition-all border border-[#33040D]/10">
            <div className="w-12 sm:w-14 h-12 sm:h-14 rounded-full flex items-center justify-center bg-[#33040D]/10 text-[#33040D] mb-3 sm:mb-4">
              <Calendar className="w-5 sm:w-6 h-5 sm:h-6" strokeWidth={2.5} />
            </div>
            <p className="text-[13px] sm:text-[14px] font-bold text-gray-900 mb-0.5 sm:mb-1">
              {dynStats.currentMonthShort ? `${dynStats.currentMonthShort} Sales` : 'This Month'}
            </p>
            <h3 className="text-[15px] sm:text-[17px] font-black text-[#33040D]">
              {isLoading ? '...' : `৳ ${dynStats.currentMonthSales.toLocaleString()}`}
            </h3>
            <span className="text-[11px] font-semibold text-gray-400 mt-0.5">
              {isLoading ? '' : `${dynStats.currentMonthOrders} orders`}
            </span>
          </RimalCard>
        </Link>
        
        <Link href="/sales" className="block">
          <RimalCard className="animate-on-load hover:-translate-y-1 hover:shadow-[0_15px_40px_-10px_rgba(0,0,0,0.08)] cursor-pointer flex flex-col items-center justify-center text-center py-6 sm:py-8 h-full transition-all">
            <div className="w-12 sm:w-14 h-12 sm:h-14 rounded-full flex items-center justify-center bg-[#33040D]/5 text-[#33040D] mb-3 sm:mb-4">
              <ShoppingCart className="w-5 sm:w-6 h-5 sm:h-6" strokeWidth={2.5} />
            </div>
            <p className="text-[13px] sm:text-[14px] font-bold text-gray-900 mb-0.5 sm:mb-1">Today's Orders</p>
            <h3 className="text-[15px] sm:text-[17px] font-black text-gray-900">
              {isLoading ? '...' : dynStats.todayOrders.toLocaleString()}
            </h3>
          </RimalCard>
        </Link>
        
        <Link href="/products" className="block">
          <RimalCard className="animate-on-load hover:-translate-y-1 hover:shadow-[0_15px_40px_-10px_rgba(0,0,0,0.08)] cursor-pointer flex flex-col items-center justify-center text-center py-6 sm:py-8 h-full transition-all">
            <div className="w-12 sm:w-14 h-12 sm:h-14 rounded-full flex items-center justify-center bg-red-50 text-red-500 mb-3 sm:mb-4">
              <AlertTriangle className="w-5 sm:w-6 h-5 sm:h-6" strokeWidth={2.5} />
            </div>
            <p className="text-[13px] sm:text-[14px] font-bold text-gray-900 mb-0.5 sm:mb-1">Low Stock Alerts</p>
            <h3 className="text-[15px] sm:text-[17px] font-black text-red-600">
              {isLoading ? '...' : `${dynStats.lowStockCount} Products`}
            </h3>
          </RimalCard>
        </Link>
        
        <Link href="/inventory" className="block">
          <RimalCard className="animate-on-load hover:-translate-y-1 hover:shadow-[0_15px_40px_-10px_rgba(0,0,0,0.08)] cursor-pointer flex flex-col items-center justify-center text-center py-6 sm:py-8 h-full transition-all">
            <div className="w-12 sm:w-14 h-12 sm:h-14 rounded-full flex items-center justify-center bg-orange-50 text-orange-500 mb-3 sm:mb-4">
              <ArrowRightLeft className="w-5 sm:w-6 h-5 sm:h-6" strokeWidth={2.5} />
            </div>
            <p className="text-[13px] sm:text-[14px] font-bold text-gray-900 mb-0.5 sm:mb-1">Pending Transfers</p>
            <h3 className="text-[15px] sm:text-[17px] font-black text-orange-600">
              {isLoading ? '...' : `${dynStats.pendingTransfers} Transfers`}
            </h3>
          </RimalCard>
        </Link>
      </div>

      {/* Main Content Area */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-10">
        
        {/* Left Column (Main Stats & Movement) */}
        <div className="xl:col-span-2 space-y-12">
          
          {/* Featured Gradient Cards */}
          <div className="animate-on-load">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-[20px] font-bold text-gray-900">Key Metrics</h2>
              <button className="text-[14px] font-semibold text-gray-400 hover:text-gray-900 transition-colors">See all</button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              {/* Dynamic Stats Cards */}
              <div className={`relative overflow-hidden rounded-[24px] p-7 text-white bg-gradient-to-br from-[#33040D] to-[#5a0a1a] shadow-lg shadow-[#33040D]/30 hover:-translate-y-1 transition-transform duration-300 cursor-pointer`}>
                <div className="absolute -top-10 -right-10 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
                <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-black/10 rounded-full blur-xl"></div>
                
                <div className="relative z-10">
                  <div className="w-12 h-12 bg-white/20 rounded-[14px] flex items-center justify-center mb-6 backdrop-blur-md border border-white/10">
                    <Package className="w-6 h-6 text-white" strokeWidth={2} />
                  </div>
                  <p className="text-white/80 text-[14px] font-medium mb-1">Total Products</p>
                  <h3 className="text-[32px] font-bold tracking-tight mb-4">{isLoading ? '...' : dynStats.products.toLocaleString()}</h3>
                  
                  <div className="flex justify-between items-center mt-6 pt-5 border-t border-white/10">
                    <span className="text-[12px] font-medium text-white/70">Total Stock: {isLoading ? '...' : dynStats.totalStock.toLocaleString()}</span>
                    <Link href="/products" className="text-[12px] font-bold bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-full transition-colors backdrop-blur-sm">View</Link>
                  </div>
                </div>
              </div>

              <div className={`relative overflow-hidden rounded-[24px] p-7 text-white bg-gradient-to-br from-[#4a0614] to-[#750e24] shadow-lg shadow-[#4a0614]/30 hover:-translate-y-1 transition-transform duration-300 cursor-pointer`}>
                <div className="absolute -top-10 -right-10 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
                <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-black/10 rounded-full blur-xl"></div>
                
                <div className="relative z-10">
                  <div className="w-12 h-12 bg-white/20 rounded-[14px] flex items-center justify-center mb-6 backdrop-blur-md border border-white/10">
                    <Store className="w-6 h-6 text-white" strokeWidth={2} />
                  </div>
                  <p className="text-white/80 text-[14px] font-medium mb-1">Total Outlets</p>
                  <h3 className="text-[32px] font-bold tracking-tight mb-4">{isLoading ? '...' : dynStats.outlets.toLocaleString()}</h3>
                  
                  <div className="flex justify-between items-center mt-6 pt-5 border-t border-white/10">
                    <span className="text-[12px] font-medium text-white/70">Store Locations</span>
                    <Link href="/outlets" className="text-[12px] font-bold bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-full transition-colors backdrop-blur-sm">View</Link>
                  </div>
                </div>
              </div>

              <div className={`relative overflow-hidden rounded-[24px] p-7 text-white bg-gradient-to-br from-[#5a0a1a] to-[#8c132d] shadow-lg shadow-[#5a0a1a]/30 hover:-translate-y-1 transition-transform duration-300 cursor-pointer`}>
                <div className="absolute -top-10 -right-10 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
                <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-black/10 rounded-full blur-xl"></div>
                
                <div className="relative z-10">
                  <div className="w-12 h-12 bg-white/20 rounded-[14px] flex items-center justify-center mb-6 backdrop-blur-md border border-white/10">
                    <Users className="w-6 h-6 text-white" strokeWidth={2} />
                  </div>
                  <p className="text-white/80 text-[14px] font-medium mb-1">Total Employees</p>
                  <h3 className="text-[32px] font-bold tracking-tight mb-4">{isLoading ? '...' : dynStats.users.toLocaleString()}</h3>
                  
                  <div className="flex justify-between items-center mt-6 pt-5 border-t border-white/10">
                    <span className="text-[12px] font-medium text-white/70">Staff Members</span>
                    <button className="text-[12px] font-bold bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-full transition-colors backdrop-blur-sm">View</button>
                  </div>
                </div>
              </div>

            </div>
          </div>

          {/* Monthly Sales Overview (Per-Month Sales with Automatic Monthly Reset) */}
          <div className="animate-on-load">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
              <div>
                <h2 className="text-[20px] font-bold text-gray-900 flex items-center gap-2">
                  Monthly Sales <span className="text-lg">📊</span>
                </h2>
                <p className="text-[12px] text-gray-500 font-medium mt-0.5">
                  Each month starts fresh from ৳ 0 on the 1st • Active: {dynStats.currentMonthName || 'Current Month'} {dynStats.currentYear}
                </p>
              </div>
              <div className="flex items-center gap-1.5 bg-gray-100 p-1 rounded-full self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setMonthlyView('rolling')}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                    monthlyView === 'rolling'
                      ? 'bg-[#33040D] text-white shadow-xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Last 12 Months
                </button>
                {(dynStats.availableYears || []).map((yr: number) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setMonthlyView(yr)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                      monthlyView === yr
                        ? 'bg-[#33040D] text-white shadow-xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    {yr}
                  </button>
                ))}
              </div>
            </div>

            <RimalCard className="!p-5 sm:!p-7">
              {(() => {
                const monthsList =
                  monthlyView === 'rolling'
                    ? (dynStats.last12Months || [])
                    : (dynStats.monthlyByYear?.[monthlyView] || []);
                const maxVal = Math.max(...monthsList.map((m: any) => m.sales || 0), 100);
                const periodTotal = monthsList.reduce((sum: number, m: any) => sum + (m.sales || 0), 0);
                const periodOrders = monthsList.reduce((sum: number, m: any) => sum + (m.orders || 0), 0);

                return (
                  <div className="space-y-6">
                    {/* Summary Header Row */}
                    <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-gray-100">
                      <div>
                        <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                          {dynStats.currentMonthName || 'Current Month'} (Starts Fresh Monthly)
                        </p>
                        <div className="flex items-baseline gap-2 mt-0.5">
                          <h3 className="text-[24px] font-black text-[#33040D]">
                            {isLoading ? '...' : `৳ ${dynStats.currentMonthSales.toLocaleString()}`}
                          </h3>
                          <span className="text-[12px] font-bold text-gray-500">
                            ({dynStats.currentMonthOrders} orders)
                          </span>
                        </div>
                      </div>
                      <div className="text-left sm:text-right">
                        <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                          {monthlyView === 'rolling' ? '12-Month Total' : `${monthlyView} Total`}
                        </p>
                        <p className="text-[16px] font-extrabold text-gray-900 mt-0.5">
                          {isLoading ? '...' : `৳ ${periodTotal.toLocaleString()}`}{' '}
                          <span className="text-[11px] font-semibold text-gray-400">({periodOrders} orders)</span>
                        </p>
                      </div>
                    </div>

                    {/* 12-Month Bar Chart */}
                    <div className="h-36 w-full flex items-end justify-between gap-1.5 sm:gap-2.5 pt-6 px-1">
                      {monthsList.map((m: any) => {
                        const heightPct = m.sales > 0 ? Math.max(14, Math.round((m.sales / maxVal) * 100)) : 8;
                        return (
                          <div key={m.key} className="flex-1 flex flex-col items-center gap-1.5 group relative min-w-0">
                            <div className="absolute -top-11 bg-gray-900 text-white text-[10px] font-semibold py-1 px-2 rounded-md pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-20 whitespace-nowrap shadow-md">
                              {m.fullMonth} {m.year}: ৳{Number(m.sales || 0).toLocaleString()} ({m.orders || 0} orders)
                            </div>
                            <div className="w-full flex items-end justify-center h-28">
                              <div
                                style={{ height: `${heightPct}%` }}
                                className={`w-full max-w-[26px] rounded-t-lg transition-all duration-500 ${
                                  m.sales > 0
                                    ? m.isCurrent
                                      ? 'bg-gradient-to-t from-[#33040D] to-[#9a1530] ring-2 ring-[#33040D]/25 shadow-sm'
                                      : 'bg-gradient-to-t from-[#33040D]/80 to-[#6a0d20]/80 group-hover:brightness-110'
                                    : m.isCurrent
                                      ? 'bg-[#33040D]/15 border border-dashed border-[#33040D]/40'
                                      : 'bg-gray-100'
                                }`}
                              />
                            </div>
                            <span className={`text-[10px] font-bold truncate max-w-full ${
                              m.isCurrent ? 'text-[#33040D]' : 'text-gray-500'
                            }`}>
                              {m.month}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Per-Month Exact Sales Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 pt-2 border-t border-gray-100">
                      {monthsList.map((m: any) => (
                        <div
                          key={m.key}
                          className={`rounded-xl p-3 border transition-all ${
                            m.isCurrent
                              ? 'bg-[#33040D]/[0.04] border-[#33040D]/30 shadow-2xs'
                              : m.sales > 0
                                ? 'bg-gray-50/70 border-gray-200/70'
                                : 'bg-gray-50/30 border-gray-100'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <span className={`text-[11px] font-bold ${m.isCurrent ? 'text-[#33040D]' : 'text-gray-600'}`}>
                              {m.month} {m.year}
                            </span>
                            {m.isCurrent && (
                              <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-full bg-[#33040D] text-white">
                                Now
                              </span>
                            )}
                          </div>
                          <p className={`text-[14px] font-black ${m.sales > 0 ? 'text-gray-900' : 'text-gray-400'}`}>
                            ৳ {Number(m.sales || 0).toLocaleString()}
                          </p>
                          <p className="text-[10px] font-medium text-gray-400 mt-0.5">
                            {m.orders || 0} {m.orders === 1 ? 'order' : 'orders'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </RimalCard>
          </div>

          {/* Recent Movement (List View) */}
          <div className="animate-on-load">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-[20px] font-bold text-gray-900 flex items-center gap-2">
                Recent Movement <span className="text-xl">⚡</span>
              </h2>
              <Link href="/sales" className="text-[13px] font-semibold text-[#33040D] hover:underline">
                View All Sales &rarr;
              </Link>
            </div>
            <div className="space-y-3">
              {isLoading ? (
                <div className="bg-gray-50 rounded-[20px] p-8 text-center border border-gray-100 flex flex-col items-center justify-center">
                  <div className="w-6 h-6 border-2 border-[#33040D] border-t-transparent rounded-full animate-spin mb-3"></div>
                  <p className="text-[13px] text-gray-500">Loading recent movements...</p>
                </div>
              ) : dynStats.recentMovements && dynStats.recentMovements.length > 0 ? (
                dynStats.recentMovements.map((mov: any) => (
                  <div
                    key={mov.id}
                    className="bg-white rounded-[18px] p-4 sm:p-5 border border-gray-100 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex items-center justify-between hover:shadow-[0_8px_24px_rgba(0,0,0,0.06)] hover:border-gray-200 transition-all"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-full bg-[#33040D]/5 text-[#33040D] flex items-center justify-center font-bold flex-shrink-0">
                        <ShoppingCart className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-[14px] font-bold text-gray-900">{mov.invoiceId || 'Sale Order'}</h4>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Paid ({mov.paymentMethod || 'Cash'})
                          </span>
                        </div>
                        <p className="text-[12px] text-gray-500 mt-0.5">
                          {mov.customer} • {mov.outlet} • {mov.itemCount} item{mov.itemCount > 1 ? 's' : ''}
                        </p>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0 ml-3 flex items-center gap-2.5">
                      <div>
                        <p className="text-[15px] sm:text-[16px] font-extrabold text-[#33040D]">
                          ৳ {Number(mov.amount || 0).toLocaleString()}
                        </p>
                        <p className="text-[11px] text-gray-400 mt-0.5">
                          {mov.time ? new Date(mov.time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPreselectedDueSale({
                            id: mov.id,
                            invoiceId: mov.invoiceId || 'Sale Order',
                            customerName: mov.customer || 'Walk-in Customer',
                            amount: Number(mov.amount) || 0,
                          })
                        }
                        className="text-[10px] font-bold px-2.5 py-1 rounded-full border border-[#33040D]/20 text-[#33040D] bg-[#33040D]/[0.04] hover:bg-[#33040D] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                        title="Add this sale to Due Reminders (does not affect sales totals)"
                      >
                        + Due
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="bg-gray-50 rounded-[20px] p-8 text-center border border-gray-100 flex flex-col items-center justify-center">
                  <Box className="w-10 h-10 text-gray-300 mb-3" />
                  <h4 className="text-[15px] font-bold text-gray-900 mb-1">No Recent Movement</h4>
                  <p className="text-[13px] text-gray-500 max-w-sm">Sales, stock ins, and transfers will appear here once POS transactions are recorded.</p>
                </div>
              )}
            </div>
          </div>

          {/* Due Reminders (Standalone — Does Not Affect Sales Calculations) */}
          <DuePaymentsSection
            preselectedSale={preselectedDueSale}
            onClearPreselected={() => setPreselectedDueSale(null)}
          />

        </div>

        {/* Right Column (Charts & Quick Actions) */}
        <div className="space-y-10">
          
          {/* Action Center */}
          <div className="animate-on-load">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-[20px] font-bold text-gray-900">Action Center</h2>
              {dynStats.lowStockCount > 0 && <span className="bg-red-50 text-red-600 text-[11px] font-bold px-3 py-1.5 rounded-full border border-red-100">{dynStats.lowStockCount} Alerts</span>}
            </div>
            <RimalCard className="!p-0 overflow-hidden">
              <div className="divide-y divide-gray-100">
                {dynStats.lowStockCount > 0 ? (
                  <div className="p-5 flex items-start gap-4 hover:bg-gray-50 transition-colors cursor-pointer group">
                    <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center flex-shrink-0 text-orange-500">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <h4 className="text-[14px] font-bold text-gray-900 group-hover:text-[#33040D] transition-colors">Low Stock Alert</h4>
                      <p className="text-[12px] text-gray-500 font-medium mt-1">{dynStats.lowStockCount} products are critically low in stock (10 or less).</p>
                      <Link href="/products" className="text-[11px] font-bold text-[#33040D] mt-2 uppercase tracking-wide hover:underline block">View Products</Link>
                    </div>
                  </div>
                ) : (
                  <div className="p-6 text-center">
                    <p className="text-[13px] font-medium text-gray-400">You're all caught up! No pending actions.</p>
                  </div>
                )}
              </div>
            </RimalCard>
          </div>

          {/* Quick Tasks */}
          <div className="animate-on-load">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-[20px] font-bold text-gray-900">Quick Tasks</h2>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Link href="/products/add" className="bg-white rounded-[20px] p-5 shadow-[0_4px_20px_rgb(0,0,0,0.03)] hover:shadow-[0_8px_30px_rgb(0,0,0,0.06)] hover:-translate-y-0.5 transition-all cursor-pointer text-center group block">
                <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-3 group-hover:bg-[#33040D]/10 transition-colors">
                  <Plus className="w-5 h-5 text-gray-600 group-hover:text-[#33040D]" />
                </div>
                <p className="text-[13px] font-bold text-gray-900 group-hover:text-[#33040D] transition-colors">Add Product</p>
              </Link>
              
              <Link href="/inventory" className="bg-white rounded-[20px] p-5 shadow-[0_4px_20px_rgb(0,0,0,0.03)] hover:shadow-[0_8px_30px_rgb(0,0,0,0.06)] hover:-translate-y-0.5 transition-all cursor-pointer text-center group block">
                <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-3 group-hover:bg-[#33040D]/10 transition-colors">
                  <ArrowRightLeft className="w-5 h-5 text-gray-600 group-hover:text-[#33040D]" />
                </div>
                <p className="text-[13px] font-bold text-gray-900 group-hover:text-[#33040D] transition-colors">Stock Transfer</p>
              </Link>
              
              <Link href="/pos" className="bg-white rounded-[20px] p-5 shadow-[0_4px_20px_rgb(0,0,0,0.03)] hover:shadow-[0_8px_30px_rgb(0,0,0,0.06)] hover:-translate-y-0.5 transition-all cursor-pointer text-center group block">
                <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-3 group-hover:bg-[#33040D]/10 transition-colors">
                  <CreditCard className="w-5 h-5 text-gray-600 group-hover:text-[#33040D]" />
                </div>
                <p className="text-[13px] font-bold text-gray-900 group-hover:text-[#33040D] transition-colors">Open POS</p>
              </Link>
              
              <Link href="/reports" className="bg-white rounded-[20px] p-5 shadow-[0_4px_20px_rgb(0,0,0,0.03)] hover:shadow-[0_8px_30px_rgb(0,0,0,0.06)] hover:-translate-y-0.5 transition-all cursor-pointer text-center group block">
                <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-3 group-hover:bg-[#33040D]/10 transition-colors">
                  <Download className="w-5 h-5 text-gray-600 group-hover:text-[#33040D]" />
                </div>
                <p className="text-[13px] font-bold text-gray-900 group-hover:text-[#33040D] transition-colors">Reports & BI</p>
              </Link>
            </div>
          </div>

          {/* Sales Trend */}
          <div className="animate-on-load">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-[20px] font-bold text-gray-900">Sales Trend</h2>
              <div className="flex gap-2">
                <span className="text-[12px] font-bold bg-[#33040D] text-white px-3 py-1.5 rounded-full shadow-sm">Last 7 Days</span>
              </div>
            </div>
            <RimalCard className="!p-6 sm:!p-8">
              <div className="flex justify-between items-end mb-6">
                <div>
                  <p className="text-[12px] font-medium text-gray-400 mb-1">Total Completed Revenue</p>
                  <h3 className="text-[22px] sm:text-[24px] font-black text-gray-900">
                    {isLoading ? '...' : `৳ ${dynStats.totalRevenue.toLocaleString()}`}
                  </h3>
                </div>
                <div className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-3 py-1 rounded-full">
                  {isLoading ? '...' : `${dynStats.totalOrders} Total Orders`}
                </div>
              </div>

              {/* Dynamic 7-day Bar Chart */}
              {(() => {
                const trend = dynStats.weeklyTrend || [];
                const maxVal = Math.max(...trend.map((t: any) => t.sales || 0), 100);

                return (
                  <div>
                    <div className="h-36 w-full flex items-end justify-between gap-2 pt-6 px-1">
                      {trend.map((item: any, idx: number) => {
                        const heightPct = Math.max(12, Math.round(((item.sales || 0) / maxVal) * 100));
                        const hasSales = (item.sales || 0) > 0;
                        return (
                          <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 group relative">
                            {/* Hover tooltip */}
                            <div className="absolute -top-10 bg-gray-900 text-white text-[10px] font-medium py-1 px-2 rounded pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-20 whitespace-nowrap shadow-md">
                              {item.day}: ৳{Number(item.sales || 0).toLocaleString()} ({item.orders || 0} orders)
                            </div>

                            {/* Bar container */}
                            <div className="w-full flex items-end justify-center h-28">
                              <div
                                style={{ height: `${heightPct}%` }}
                                className={`w-full max-w-[28px] rounded-t-lg transition-all duration-500 ${
                                  hasSales
                                    ? 'bg-gradient-to-t from-[#33040D] to-[#6a0d20] shadow-sm group-hover:brightness-110'
                                    : 'bg-gray-100'
                                }`}
                              />
                            </div>
                            
                            {/* Day label */}
                            <span className="text-[11px] font-bold text-gray-500 group-hover:text-gray-900 transition-colors">
                              {item.day}
                            </span>
                            <span className="text-[9px] text-gray-400 -mt-1">
                              {item.date}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </RimalCard>
          </div>

          {/* Regular Sales Calendar */}
          <RegularSalesCalendar
            dailySales={dynStats.dailySales || {}}
            todayDateKey={dynStats.todayDateKey || ''}
            isLoading={isLoading}
          />

        </div>
      </div>
    </div>
  );
}
