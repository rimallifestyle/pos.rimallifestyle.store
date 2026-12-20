'use server';

import dbConnect from '@/lib/rimal-db';
import Product from '@/models/Product';
import Outlet from '@/models/Outlet';
import User from '@/models/User';
import Sale from '@/models/Sale';
import Transfer from '@/models/Transfer';

export async function getDashboardStats() {
  try {
    await dbConnect();
    
    // Bangladesh Standard Time is UTC+6
    const BD_OFFSET_HOURS = 6;
    const nowUtc = new Date();
    const nowBd = new Date(nowUtc.getTime() + BD_OFFSET_HOURS * 60 * 60 * 1000);

    const bdYear = nowBd.getUTCFullYear();
    const bdMonth = nowBd.getUTCMonth();
    const bdDate = nowBd.getUTCDate();

    // Start of today in BD (00:00:00 BD) converted to UTC
    const startOfToday = new Date(Date.UTC(bdYear, bdMonth, bdDate, 0 - BD_OFFSET_HOURS, 0, 0, 0));
    // End of today in BD (23:59:59.999 BD) converted to UTC
    const endOfToday = new Date(Date.UTC(bdYear, bdMonth, bdDate, 23 - BD_OFFSET_HOURS, 59, 59, 999));

    // 1. Sales Today (Live calculation from Sale collection)
    const salesToday = await Sale.find({
      createdAt: { $gte: startOfToday, $lte: endOfToday },
      status: 'COMPLETED'
    }).lean();

    const todaySales = salesToday.reduce((sum: number, s: any) => sum + (Number(s.total) || 0), 0);
    const todayOrders = salesToday.length;

    // 2. Total Revenue & All Completed Sales
    const allCompletedSales = await Sale.find({ status: 'COMPLETED' }, 'total createdAt items customerName paymentMethod invoiceId outletId')
      .populate('outletId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    const totalRevenue = allCompletedSales.reduce((sum: number, s: any) => sum + (Number(s.total) || 0), 0);
    const totalOrders = allCompletedSales.length;

    // 3. Pending Transfers
    const pendingTransfers = await Transfer.countDocuments({
      status: { $in: ['LOADING', 'IN_TRANSIT'] }
    });

    // 4. Total Products
    const productsCount = await Product.countDocuments({ isActive: { $ne: false } });
    
    // 5. Total Outlets
    const outletsCount = await Outlet.countDocuments();
    
    // 6. Total Users / Employees
    const usersCount = await User.countDocuments();
    
    // 7. Total Stock & Low Stock
    const products = await Product.find({}, 'variants totalStock').lean();
    let totalStock = 0;
    let lowStockCount = 0;
    
    products.forEach((p: any) => {
      let productStock = 0;
      let hasLowStock = false;
      if (p.variants && p.variants.length > 0) {
        p.variants.forEach((v: any) => {
          const qty = Number(v.quantity) || 0;
          productStock += qty;
          if (qty <= 10) {
            hasLowStock = true;
          }
        });
      } else {
        productStock = Number(p.totalStock) || 0;
      }
      totalStock += productStock;
      if (hasLowStock || productStock <= 10) lowStockCount++;
    });

    // 8. Recent Movements (latest 6 sales)
    const recentMovements = allCompletedSales.slice(0, 6).map((s: any) => ({
      id: s._id.toString(),
      type: 'sale',
      invoiceId: s.invoiceId,
      outlet: s.outletId?.name || s.outletId?.location || 'Mirpur 13 Branch',
      amount: s.total || 0,
      itemCount: s.items?.reduce((acc: number, i: any) => acc + (i.quantity || 1), 0) || s.items?.length || 1,
      customer: s.customerName || 'Walk-in Customer',
      paymentMethod: s.paymentMethod,
      time: s.createdAt
    }));

    // 9. Weekly Sales Trend (last 7 days)
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const weeklyTrend: any[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.UTC(bdYear, bdMonth, bdDate - i, 0, 0, 0, 0));
      const dayStart = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0 - BD_OFFSET_HOURS, 0, 0, 0));
      const dayEnd = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23 - BD_OFFSET_HOURS, 59, 59, 999));

      const daySales = allCompletedSales.filter((s: any) => {
        const sTime = new Date(s.createdAt).getTime();
        return sTime >= dayStart.getTime() && sTime <= dayEnd.getTime();
      });

      const dayTotal = daySales.reduce((sum: number, s: any) => sum + (Number(s.total) || 0), 0);

      weeklyTrend.push({
        day: dayNames[d.getUTCDay()],
        date: `${d.getUTCDate()}/${d.getUTCMonth() + 1}`,
        sales: dayTotal,
        orders: daySales.length
      });
    }

    // 10. Daily Sales Map (BD Time UTC+6, keyed by YYYY-MM-DD) for Regular Sales Calendar
    const pad2 = (n: number) => String(n).padStart(2, '0');
    const todayDateKey = `${bdYear}-${pad2(bdMonth + 1)}-${pad2(bdDate)}`;
    const dailySales: Record<string, { sales: number; orders: number; items: number }> = {};

    type LeanSaleItem = { quantity?: number };
    type LeanCompletedSale = {
      _id: { toString(): string };
      invoiceId?: string;
      outletId?: { name?: string } | null;
      customerName?: string;
      paymentMethod?: string;
      total?: number;
      items?: LeanSaleItem[];
      createdAt?: Date | string;
    };

    for (const s of allCompletedSales as LeanCompletedSale[]) {
      if (!s.createdAt) continue;
      const sBd = new Date(new Date(s.createdAt).getTime() + BD_OFFSET_HOURS * 60 * 60 * 1000);
      const dKey = `${sBd.getUTCFullYear()}-${pad2(sBd.getUTCMonth() + 1)}-${pad2(sBd.getUTCDate())}`;
      const existing = dailySales[dKey] || { sales: 0, orders: 0, items: 0 };
      existing.sales += Number(s.total) || 0;
      existing.orders += 1;
      existing.items +=
        s.items?.reduce((acc, i) => acc + (Number(i.quantity) || 1), 0) || s.items?.length || 1;
      dailySales[dKey] = existing;
    }

    // 11. Monthly Sales Breakdown & Current Month Resetting Stats (BD Time UTC+6)
    const monthNamesShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthNamesFull = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    const monthMap = new Map<string, { sales: number; orders: number }>();
    const yearsSet = new Set<number>([bdYear]);

    for (const s of allCompletedSales as any[]) {
      if (!s.createdAt) continue;
      const sBd = new Date(new Date(s.createdAt).getTime() + BD_OFFSET_HOURS * 60 * 60 * 1000);
      const sYear = sBd.getUTCFullYear();
      const sMonth = sBd.getUTCMonth();
      const key = `${sYear}-${sMonth}`;
      yearsSet.add(sYear);
      const existing = monthMap.get(key) || { sales: 0, orders: 0 };
      existing.sales += Number(s.total) || 0;
      existing.orders += 1;
      monthMap.set(key, existing);
    }

    const currentMonthKey = `${bdYear}-${bdMonth}`;
    const currentMonthStats = monthMap.get(currentMonthKey) || { sales: 0, orders: 0 };

    // Last 12 rolling months ending at current month (so prior Dec remains visible in Jan while Jan starts at 0)
    const last12Months: any[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(Date.UTC(bdYear, bdMonth - i, 1));
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth();
      const key = `${y}-${m}`;
      const entry = monthMap.get(key) || { sales: 0, orders: 0 };
      last12Months.push({
        key,
        month: monthNamesShort[m],
        fullMonth: monthNamesFull[m],
        year: y,
        label: `${monthNamesShort[m]} '${String(y).slice(-2)}`,
        sales: entry.sales,
        orders: entry.orders,
        isCurrent: y === bdYear && m === bdMonth
      });
    }

    // Full Jan-Dec breakdown per year (descending year order)
    const availableYears = Array.from(yearsSet).sort((a, b) => b - a);
    const monthlyByYear: Record<number, any[]> = {};
    for (const y of availableYears) {
      monthlyByYear[y] = monthNamesShort.map((shortName, m) => {
        const key = `${y}-${m}`;
        const entry = monthMap.get(key) || { sales: 0, orders: 0 };
        return {
          key,
          month: shortName,
          fullMonth: monthNamesFull[m],
          year: y,
          label: shortName,
          sales: entry.sales,
          orders: entry.orders,
          isCurrent: y === bdYear && m === bdMonth
        };
      });
    }

    return {
      success: true,
      stats: {
        todaySales,
        todayOrders,
        currentMonthSales: currentMonthStats.sales,
        currentMonthOrders: currentMonthStats.orders,
        currentMonthName: monthNamesFull[bdMonth],
        currentMonthShort: monthNamesShort[bdMonth],
        currentYear: bdYear,
        totalRevenue,
        totalOrders,
        pendingTransfers,
        products: productsCount,
        outlets: outletsCount,
        users: usersCount,
        totalStock,
        lowStockCount,
        recentMovements,
        weeklyTrend,
        dailySales,
        todayDateKey,
        last12Months,
        availableYears,
        monthlyByYear
      }
    };
  } catch (error: any) {
    console.error('Error fetching dashboard stats:', error);
    return { success: false, error: error.message };
  }
}

export async function getDailySalesDetails(dateKey: string) {
  try {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
    if (!match) {
      return { success: false, error: 'Invalid date format', orders: [] };
    }

    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);

    if (month < 0 || month > 11 || day < 1 || day > 31) {
      return { success: false, error: 'Invalid date value', orders: [] };
    }

    await dbConnect();

    const BD_OFFSET_HOURS = 6;
    const dayStart = new Date(Date.UTC(year, month, day, 0 - BD_OFFSET_HOURS, 0, 0, 0));
    const dayEnd = new Date(Date.UTC(year, month, day, 23 - BD_OFFSET_HOURS, 59, 59, 999));

    const sales = await Sale.find({
      createdAt: { $gte: dayStart, $lte: dayEnd },
      status: 'COMPLETED'
    }, 'total createdAt items customerName paymentMethod invoiceId outletId')
      .populate('outletId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    type LeanDaySaleItem = { quantity?: number };
    type LeanDaySale = {
      _id: { toString(): string };
      invoiceId?: string;
      outletId?: { name?: string } | null;
      customerName?: string;
      paymentMethod?: string;
      total?: number;
      items?: LeanDaySaleItem[];
      createdAt?: Date | string;
    };

    const orders = (sales as unknown as LeanDaySale[]).map((s) => ({
      id: s._id.toString(),
      invoiceId: s.invoiceId || 'Sale Order',
      outlet: s.outletId?.name || 'Main Branch',
      amount: Number(s.total) || 0,
      itemCount: s.items?.reduce((acc, i) => acc + (Number(i.quantity) || 1), 0) || s.items?.length || 1,
      customer: s.customerName || 'Walk-in Customer',
      paymentMethod: s.paymentMethod || 'CASH',
      time: s.createdAt ? new Date(s.createdAt).toISOString() : ''
    }));

    return { success: true, orders };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch daily sales details';
    console.error('Error fetching daily sales details:', error);
    return { success: false, error: message, orders: [] };
  }
}
