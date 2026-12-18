'use server';

import dbConnect from '@/lib/rimal-db';
import Product from '@/models/Product';
import Inventory from '@/models/Inventory';
import Sale from '@/models/Sale';
import Outlet from '@/models/Outlet';
import User from '@/models/User';
import mongoose from 'mongoose';
import { getCurrentSession } from './auth';
import { sendSalePushNotification } from '@/lib/onesignal';

export async function getPosContext() {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return {
        cashierName: 'Cashier',
        outletName: 'RIMAL.',
        outletLocation: 'Mirpur 13 Branch'
      };
    }
    
    await dbConnect();
    
    // Fetch user from DB to get the latest outletId
    const user = await User.findById(session.id).lean();
    if (!user) {
      return {
        cashierName: session.name || 'Cashier',
        outletName: 'RIMAL.',
        outletLocation: 'Mirpur 13 Branch'
      };
    }

    let outletName = 'RIMAL.';
    let outletLocation = 'Mirpur 13 Branch';
    
    let outlet: any = null;
    if (user.outletId) {
      outlet = await Outlet.findById(user.outletId).lean();
    }
    if (!outlet) {
      outlet = await Outlet.findOne({ isActive: true }).lean();
    }
    
    if (outlet) {
      outletName = 'RIMAL.';
      const loc = outlet.location || 'Mirpur 13';
      outletLocation = loc.toLowerCase().includes('branch') ? loc : `${loc} Branch`;
    }
    
    return {
      cashierName: session.name || 'Cashier',
      outletName,
      outletLocation
    };
  } catch (error) {
    console.error('Failed to get POS context:', error);
    return {
      cashierName: 'Cashier',
      outletName: 'RIMAL.',
      outletLocation: 'Mirpur 13 Branch'
    };
  }
}

export async function getPosProducts(outletId?: string | null) {
  try {
    await dbConnect();
    let targetOutletId = outletId;
    if (targetOutletId === undefined) {
      const session = await getCurrentSession();
      if (session) {
        const user = await User.findById(session.id).lean();
        targetOutletId = user?.outletId ? user.outletId.toString() : null;
      } else {
        targetOutletId = null;
      }
    }

    const products = await Product.find({ isActive: true }).lean();
    
    // Fetch outlet-specific inventory (if user belongs to an outlet) AND master warehouse inventory
    const [outletInventory, warehouseInventory] = await Promise.all([
      targetOutletId ? Inventory.find({ outletId: targetOutletId }).lean() : Promise.resolve([]),
      Inventory.find({ outletId: null }).lean()
    ]);
    
    const posProducts: any[] = [];
    
    for (const p of products) {
      for (const v of (p as any).variants) {
        const outletStockItem = (outletInventory as any[]).find((i: any) => i.sku === v.sku);
        const whStockItem = (warehouseInventory as any[]).find((i: any) => i.sku === v.sku);
        // Priority: explicit outlet allocation -> master warehouse inventory -> variant's own quantity field
        const stock = outletStockItem
          ? outletStockItem.quantity
          : whStockItem
            ? whStockItem.quantity
            : (v.quantity || 0);
        
        const hasColor = v.color && v.color !== 'Standard' && v.color !== 'Default' && v.color.trim() !== '';
        const hasSize = v.size && v.size.trim() !== '';
        let variantLabel = 'Standard';
        if (hasColor && hasSize) {
          variantLabel = `${v.color} / ${v.size}`;
        } else if (hasSize) {
          variantLabel = `Size: ${v.size}`;
        } else if (hasColor) {
          variantLabel = v.color;
        }

        posProducts.push({
          id: `${p._id.toString()}_${v.sku}`,
          productId: p._id.toString(),
          name: p.title,
          variant: variantLabel,
          sku: v.sku,
          price: v.price,
          stock: stock,
          category: p.category,
          subCategory: (p as any).subCategory || '',
          img: p.imageUrl || 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=150&q=80'
        });
      }
    }
    
    return JSON.parse(JSON.stringify(posProducts));
  } catch (error) {
    console.error('Failed to get POS products:', error);
    return [];
  }
}

export async function saveSale(data: any) {
  try {
    await dbConnect();
    const session = await getCurrentSession();
    const user = session ? await User.findById(session.id).lean() : null;
    let outletId = user?.outletId || null;
    if (!outletId) {
      const activeOutlet = await Outlet.findOne({ isActive: true }).lean();
      if (activeOutlet) {
        outletId = activeOutlet._id;
      }
    }

    // Double-order prevention: Check if an identical sale was created within the last 6 seconds
    const recentDuplicate = await Sale.findOne({
      outletId: outletId || null,
      total: data.total,
      paymentMethod: data.paymentMethod === 'Cash' ? 'CASH' : data.paymentMethod === 'MFS' ? 'MFS' : 'CARD',
      createdAt: { $gte: new Date(Date.now() - 6000) }
    }).sort({ createdAt: -1 });

    if (recentDuplicate) {
      const incomingSkus = (data.items || []).map((i: any) => `${i.sku || i.productId}_${i.quantity}`).sort().join('|');
      const recentSkus = (recentDuplicate.items || []).map((i: any) => `${i.sku || i.productId}_${i.quantity}`).sort().join('|');

      if (incomingSkus === recentSkus) {
        console.warn(`[saveSale] Duplicate sale request detected & blocked. Returning existing invoice: ${recentDuplicate.invoiceId}`);
        return { success: true, invoiceId: recentDuplicate.invoiceId };
      }
    }

    // Create Sale invoiceId
    const invoiceId = `INV-${Math.floor(100000 + Math.random() * 900000)}`;
    
    // Decrease stock for each sold item
    for (const item of data.items) {
      const soldQty = Number(item.quantity) || 1;

      // 1. Find Product by productId or variant SKU
      let product: any = null;
      if (item.productId) {
        product = await Product.findById(item.productId);
      }
      if (!product && item.sku) {
        product = await Product.findOne({ 'variants.sku': item.sku });
      }

      // Check if this SKU has an explicit outlet inventory allocation (from warehouse dispatch)
      const outletInv = outletId ? await Inventory.findOne({ sku: item.sku, outletId }) : null;

      if (outletInv) {
        // Dispatched outlet stock mode: deduct ONLY from this outlet's inventory
        outletInv.quantity = Math.max(0, (Number(outletInv.quantity) || 0) - soldQty);
        outletInv.lastRestocked = new Date();
        await outletInv.save();
      } else {
        // Unified / master stock mode: deduct from Product.variants, Product.totalStock, and Master Inventory (outletId: null)
        // Do NOT create a separate outlet Inventory doc here, so editing product/warehouse stock stays in sync with POS.
        let variantFound: any = null;
        if (product && product.variants) {
          variantFound = product.variants.find((v: any) => v.sku === item.sku);
          if (variantFound) {
            variantFound.quantity = Math.max(0, (Number(variantFound.quantity) || 0) - soldQty);
          }
          product.totalStock = product.variants.reduce(
            (acc: number, curr: any) => acc + (Number(curr.quantity) || 0),
            0
          );
          await product.save();
        }

        const whInv = await Inventory.findOne({ sku: item.sku, outletId: null });
        if (whInv) {
          whInv.quantity = Math.max(0, (Number(whInv.quantity) || 0) - soldQty);
          whInv.lastRestocked = new Date();
          await whInv.save();
        } else if (product) {
          await Inventory.create({
            productId: product._id,
            sku: item.sku,
            outletId: null,
            quantity: variantFound ? variantFound.quantity : 0,
            lastRestocked: new Date()
          });
        }
      }
    }
    
    const newSale = await Sale.create({
      invoiceId,
      outletId: outletId,
      cashierId: session?.id || null,
      customerName: data.customerName,
      customerPhone: data.customerPhone,
      items: data.items.map((i: any) => ({
        productId: i.productId,
        sku: i.sku,
        quantity: i.quantity,
        priceAtSale: i.price
      })),
      subtotal: data.subtotal,
      discount: data.discount,
      total: data.total,
      paymentMethod: data.paymentMethod === 'Cash' ? 'CASH' : data.paymentMethod === 'MFS' ? 'MFS' : 'CARD',
      paymentProvider: data.paymentProvider,
      status: 'COMPLETED'
    });

    // Trigger OneSignal push notification to all subscribed devices
    try {
      let outletName = 'Main Outlet';
      if (user?.outletId) {
        const outlet = await Outlet.findById(user.outletId).lean();
        if (outlet) outletName = (outlet as any).name;
      }

      await sendSalePushNotification({
        invoiceId,
        total: data.total,
        itemsCount: data.items.reduce((acc: number, item: any) => acc + (item.quantity || 1), 0),
        customerName: data.customerName,
        outletName
      });
    } catch (pushErr) {
      console.error('[OneSignal] Failed preparing/sending sale push notification:', pushErr);
    }
    
    return { success: true, invoiceId };
  } catch (error) {
    console.error('Failed to save sale:', error);
    return { success: false, error: 'Database error' };
  }
}

export async function getSaleByInvoice(invoiceId: string) {
  try {
    await dbConnect();
    const sale = await Sale.findOne({ invoiceId })
      .populate('items.productId')
      .lean();
      
    if (!sale) return { success: false, error: 'Invoice not found' };
    
    // Process items
    const processedSale = {
      ...sale,
      _id: (sale as any)._id.toString(),
      items: (sale as any).items.map((item: any) => ({
        id: item._id?.toString(),
        productId: item.productId?._id?.toString(),
        sku: item.sku || '',
        name: item.productId?.title || 'Unknown Product',
        price: item.priceAtSale,
        quantity: item.quantity,
      }))
    };
    
    return { success: true, sale: JSON.parse(JSON.stringify(processedSale)) };
  } catch (error) {
    console.error('Failed to fetch sale:', error);
    return { success: false, error: 'Database error' };
  }
}

export async function processReturn(invoiceId: string) {
  try {
    await dbConnect();
    const sale = await Sale.findOne({ invoiceId });
    if (!sale) return { success: false, error: 'Invoice not found' };
    if (sale.status === 'REFUNDED') return { success: false, error: 'Already refunded' };
    
    sale.status = 'REFUNDED';
    sale.refundedAt = new Date();
    await sale.save();
    
    // Restock items back to whichever inventory pool they were sold from
    for (const item of (sale.items || [])) {
      const returnQty = Number(item.quantity) || 1;
      
      let product: any = null;
      if (item.productId) {
        product = await Product.findById(item.productId);
      }
      if (!product && item.sku) {
        product = await Product.findOne({ 'variants.sku': item.sku });
      }

      const outletInv = (sale.outletId && item.sku)
        ? await Inventory.findOne({ sku: item.sku, outletId: sale.outletId })
        : null;

      if (outletInv) {
        outletInv.quantity = (Number(outletInv.quantity) || 0) + returnQty;
        outletInv.lastRestocked = new Date();
        await outletInv.save();
      } else {
        let updatedVariantQty = returnQty;
        if (product && product.variants) {
          const variant = product.variants.find((v: any) => v.sku === item.sku);
          if (variant) {
            variant.quantity = (Number(variant.quantity) || 0) + returnQty;
            updatedVariantQty = variant.quantity;
          }
          product.totalStock = product.variants.reduce(
            (acc: number, curr: any) => acc + (Number(curr.quantity) || 0),
            0
          );
          await product.save();
        }

        if (item.sku) {
          const whInv = await Inventory.findOne({ sku: item.sku, outletId: null });
          if (whInv) {
            whInv.quantity = (Number(whInv.quantity) || 0) + returnQty;
            whInv.lastRestocked = new Date();
            await whInv.save();
          } else if (product) {
            await Inventory.create({
              productId: product._id,
              sku: item.sku,
              outletId: null,
              quantity: updatedVariantQty,
              lastRestocked: new Date()
            });
          }
        }
      }
    }
    
    return { success: true };
  } catch (error) {
    console.error('Failed to process return:', error);
    return { success: false, error: 'Database error' };
  }
}

export async function getEndOfDayReport() {
  try {
    await dbConnect();
    const session = await getCurrentSession();
    if (!session) return { success: false, error: 'Unauthorized' };

    const user = await User.findById(session.id).lean();
    if (!user) return { success: false, error: 'User not found' };

    // Resolve outlet scope (matching saveSale behavior)
    let outletId: any = user.outletId || null;
    if (!outletId) {
      const activeOutlet = await Outlet.findOne({ isActive: true }).lean();
      if (activeOutlet) {
        outletId = activeOutlet._id;
      }
    }

    // Set today's date range in Bangladesh Standard Time (UTC+6)
    const BD_OFFSET_HOURS = 6;
    const nowUtc = new Date();
    const nowBd = new Date(nowUtc.getTime() + BD_OFFSET_HOURS * 60 * 60 * 1000);
    const bdYear = nowBd.getUTCFullYear();
    const bdMonth = nowBd.getUTCMonth();
    const bdDate = nowBd.getUTCDate();

    const startOfDay = new Date(Date.UTC(bdYear, bdMonth, bdDate, 0 - BD_OFFSET_HOURS, 0, 0, 0));
    const endOfDay = new Date(Date.UTC(bdYear, bdMonth, bdDate, 23 - BD_OFFSET_HOURS, 59, 59, 999));
    const bdDateStr = `${bdYear}-${String(bdMonth + 1).padStart(2, '0')}-${String(bdDate).padStart(2, '0')}`;

    const baseQuery: any = {
      outletId: outletId || null
    };

    const sales = await Sale.find({
      ...baseQuery,
      createdAt: { $gte: startOfDay, $lte: endOfDay },
      status: 'COMPLETED'
    }).lean();

    const totalSales = sales.reduce((acc, sale) => acc + (sale.total || 0), 0);
    const totalCash = sales.filter(s => s.paymentMethod === 'CASH').reduce((acc, sale) => acc + (sale.total || 0), 0);
    const totalCard = sales.filter(s => s.paymentMethod === 'CARD').reduce((acc, sale) => acc + (sale.total || 0), 0);
    const totalMfs = sales.filter(s => s.paymentMethod === 'MFS').reduce((acc, sale) => acc + (sale.total || 0), 0);
    const totalDiscounts = sales.reduce((acc, sale) => acc + (sale.discount || 0), 0);
    
    // Refunds processed today (covers both same-day sales and previous-day sales returned today)
    const refunds = await Sale.find({
      ...baseQuery,
      status: 'REFUNDED',
      $or: [
        { refundedAt: { $gte: startOfDay, $lte: endOfDay } },
        { refundedAt: { $exists: false }, updatedAt: { $gte: startOfDay, $lte: endOfDay } }
      ]
    }).populate('items.productId', 'title variants').lean();

    const totalRefunds = refunds.reduce((acc, sale) => acc + (sale.total || 0), 0);
    // Only prior-day refunds reduce cash beyond completed sales (same-day refunds are already excluded from `sales`)
    const priorDayRefunds = refunds
      .filter(r => new Date((r as any).createdAt) < startOfDay)
      .reduce((acc, sale) => acc + (sale.total || 0), 0);
    const netTotal = totalSales - priorDayRefunds;

    // Aggregate returned products for today
    const returnedItemsMap = new Map<string, {
      name: string;
      sku: string;
      variant: string;
      quantity: number;
      amount: number;
      invoices: string[];
    }>();
    let totalReturnedQty = 0;

    for (const refSale of refunds as any[]) {
      for (const item of (refSale.items || [])) {
        const qty = Number(item.quantity) || 1;
        totalReturnedQty += qty;

        const prod = item.productId;
        const title = prod?.title || item.sku || 'Unknown Product';
        const variantObj = prod?.variants?.find((v: any) => v.sku === item.sku);
        const variantParts = variantObj
          ? [
              variantObj.color && variantObj.color !== 'Standard' && variantObj.color !== 'Default' ? variantObj.color : '',
              variantObj.size && variantObj.size !== 'Free Size' ? variantObj.size : ''
            ].filter(Boolean)
          : [];
        const variantLabel = variantParts.join(' / ');
        const key = item.sku || (prod?._id ? prod._id.toString() : title);
        const itemAmount = (Number(item.priceAtSale) || 0) * qty;

        const existing = returnedItemsMap.get(key);
        if (existing) {
          existing.quantity += qty;
          existing.amount += itemAmount;
          if (refSale.invoiceId && !existing.invoices.includes(refSale.invoiceId)) {
            existing.invoices.push(refSale.invoiceId);
          }
        } else {
          returnedItemsMap.set(key, {
            name: title,
            sku: item.sku || '',
            variant: variantLabel,
            quantity: qty,
            amount: itemAmount,
            invoices: refSale.invoiceId ? [refSale.invoiceId] : []
          });
        }
      }
    }

    return {
      success: true,
      report: {
        date: bdDateStr,
        transactionsCount: sales.length,
        refundsCount: refunds.length,
        totalReturnedQty,
        returnedItems: JSON.parse(JSON.stringify(Array.from(returnedItemsMap.values()))),
        totalSales,
        totalCash,
        totalCard,
        totalMfs,
        totalDiscounts,
        totalRefunds,
        netTotal
      }
    };
  } catch (error) {
    console.error('Failed to generate end of day report:', error);
    return { success: false, error: 'Database error' };
  }
}
