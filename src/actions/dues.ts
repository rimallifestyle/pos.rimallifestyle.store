'use server';

import mongoose from 'mongoose';
import dbConnect from '@/lib/rimal-db';
import DueReminder from '@/models/DueReminder';
import Sale from '@/models/Sale';

export interface DueSaleRefDTO {
  saleId: string;
  invoiceId: string;
  amount: number;
  saleDate: string;
}

export interface DueReminderDTO {
  id: string;
  customerName: string;
  customerPhone: string;
  sales: DueSaleRefDTO[];
  totalAmount: number;
  dueDate: string; // YYYY-MM-DD in BD time (UTC+6)
  note: string;
  status: 'PENDING' | 'CLEARED';
  clearedAt: string | null;
  createdAt: string;
}

export interface SelectableSaleDTO {
  id: string;
  invoiceId: string;
  customerName: string;
  customerPhone: string;
  amount: number;
  paymentMethod: string;
  itemCount: number;
  createdAt: string;
}

const BD_OFFSET_HOURS = 6;
const pad2 = (n: number) => String(n).padStart(2, '0');

function toBdDateKey(value: Date | string): string {
  const dt = new Date(new Date(value).getTime() + BD_OFFSET_HOURS * 60 * 60 * 1000);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

function parseBdDateKeyToUtcNoon(dateKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  // Store at 12:00 UTC on the selected calendar day so date formatting never drifts across timezones
  return new Date(Date.UTC(year, month, day, 12, 0, 0, 0));
}

type LeanDueDoc = {
  _id: { toString(): string };
  customerName: string;
  customerPhone?: string;
  sales?: Array<{
    saleId: { toString(): string };
    invoiceId: string;
    amount: number;
    saleDate?: Date | string;
  }>;
  totalAmount: number;
  dueDate: Date | string;
  note?: string;
  status: 'PENDING' | 'CLEARED';
  clearedAt?: Date | string | null;
  createdAt?: Date | string;
};

function mapDueDoc(doc: LeanDueDoc): DueReminderDTO {
  return {
    id: doc._id.toString(),
    customerName: doc.customerName || 'Walk-in Customer',
    customerPhone: doc.customerPhone || '',
    sales: (doc.sales || []).map((s) => ({
      saleId: s.saleId.toString(),
      invoiceId: s.invoiceId || 'Sale',
      amount: Number(s.amount) || 0,
      saleDate: s.saleDate ? new Date(s.saleDate).toISOString() : '',
    })),
    totalAmount: Number(doc.totalAmount) || 0,
    dueDate: toBdDateKey(doc.dueDate),
    note: doc.note || '',
    status: doc.status === 'CLEARED' ? 'CLEARED' : 'PENDING',
    clearedAt: doc.clearedAt ? new Date(doc.clearedAt).toISOString() : null,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
  };
}

export async function getDueReminders() {
  try {
    await dbConnect();
    const docs = await DueReminder.find({})
      .sort({ status: -1, dueDate: 1, createdAt: -1 })
      .lean();

    const dues = (docs as unknown as LeanDueDoc[]).map(mapDueDoc);
    const todayKey = toBdDateKey(new Date());

    return { success: true, dues, todayKey };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load due reminders';
    console.error('Error loading due reminders:', error);
    return { success: false, error: message, dues: [] as DueReminderDTO[], todayKey: toBdDateKey(new Date()) };
  }
}

export async function getSelectableSalesForDue(search?: string) {
  try {
    await dbConnect();

    const filter: Record<string, unknown> = { status: 'COMPLETED' };
    const q = (search || '').trim();
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { invoiceId: { $regex: escaped, $options: 'i' } },
        { customerName: { $regex: escaped, $options: 'i' } },
        { customerPhone: { $regex: escaped, $options: 'i' } },
      ];
    }

    const sales = await Sale.find(
      filter,
      'invoiceId customerName customerPhone total paymentMethod items createdAt'
    )
      .sort({ createdAt: -1 })
      .limit(120)
      .lean();

    type LeanSaleRow = {
      _id: { toString(): string };
      invoiceId?: string;
      customerName?: string;
      customerPhone?: string;
      total?: number;
      paymentMethod?: string;
      items?: Array<{ quantity?: number }>;
      createdAt?: Date | string;
    };

    const items: SelectableSaleDTO[] = (sales as unknown as LeanSaleRow[]).map((s) => ({
      id: s._id.toString(),
      invoiceId: s.invoiceId || 'Sale',
      customerName: s.customerName || 'Walk-in Customer',
      customerPhone: s.customerPhone || '',
      amount: Number(s.total) || 0,
      paymentMethod: s.paymentMethod || 'CASH',
      itemCount: s.items?.reduce((acc, i) => acc + (Number(i.quantity) || 1), 0) || s.items?.length || 1,
      createdAt: s.createdAt ? new Date(s.createdAt).toISOString() : '',
    }));

    return { success: true, sales: items };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load sales';
    console.error('Error loading sales for due selector:', error);
    return { success: false, error: message, sales: [] as SelectableSaleDTO[] };
  }
}

export async function createDueReminder(input: {
  customerName: string;
  customerPhone?: string;
  saleIds: string[];
  dueDate: string; // YYYY-MM-DD
  totalAmount?: number;
  note?: string;
}) {
  try {
    const customerName = (input.customerName || '').trim();
    if (!customerName) {
      return { success: false, error: 'Customer name is required' };
    }

    const dueDate = parseBdDateKeyToUtcNoon(input.dueDate || '');
    if (!dueDate) {
      return { success: false, error: 'Please select a valid due date' };
    }

    const uniqueSaleIds = Array.from(new Set((input.saleIds || []).filter((id) => mongoose.Types.ObjectId.isValid(id))));
    if (uniqueSaleIds.length === 0) {
      return { success: false, error: 'Please select at least one sale' };
    }

    await dbConnect();

    const matchedSales = await Sale.find(
      { _id: { $in: uniqueSaleIds } },
      'invoiceId total createdAt'
    ).lean();

    type MatchedSale = {
      _id: { toString(): string };
      invoiceId?: string;
      total?: number;
      createdAt?: Date | string;
    };

    const snapshots = (matchedSales as unknown as MatchedSale[]).map((s) => ({
      saleId: new mongoose.Types.ObjectId(s._id.toString()),
      invoiceId: s.invoiceId || 'Sale',
      amount: Number(s.total) || 0,
      saleDate: s.createdAt ? new Date(s.createdAt) : new Date(),
    }));

    if (snapshots.length === 0) {
      return { success: false, error: 'Selected sales could not be found' };
    }

    const sumFromSales = snapshots.reduce((sum, s) => sum + s.amount, 0);
    const customAmount =
      input.totalAmount !== undefined && Number.isFinite(Number(input.totalAmount)) && Number(input.totalAmount) >= 0
        ? Number(input.totalAmount)
        : sumFromSales;

    const created = await DueReminder.create({
      customerName,
      customerPhone: (input.customerPhone || '').trim(),
      sales: snapshots,
      totalAmount: customAmount,
      dueDate,
      note: (input.note || '').trim(),
      status: 'PENDING',
      clearedAt: null,
    });

    return { success: true, due: mapDueDoc(created.toObject() as unknown as LeanDueDoc) };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to save due reminder';
    console.error('Error creating due reminder:', error);
    return { success: false, error: message };
  }
}

export async function updateDueReminder(
  id: string,
  input: {
    customerName: string;
    customerPhone?: string;
    saleIds?: string[];
    dueDate: string; // YYYY-MM-DD
    totalAmount: number;
    note?: string;
  }
) {
  try {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return { success: false, error: 'Invalid reminder ID' };
    }

    const customerName = (input.customerName || '').trim();
    if (!customerName) {
      return { success: false, error: 'Customer name is required' };
    }

    const dueDate = parseBdDateKeyToUtcNoon(input.dueDate || '');
    if (!dueDate) {
      return { success: false, error: 'Please select a valid due date' };
    }

    const totalAmount = Number(input.totalAmount);
    if (!Number.isFinite(totalAmount) || totalAmount < 0) {
      return { success: false, error: 'Please enter a valid due amount' };
    }

    await dbConnect();

    const existing = await DueReminder.findById(id).lean() as unknown as LeanDueDoc | null;
    if (!existing) {
      return { success: false, error: 'Due reminder not found' };
    }

    const updateFields: Record<string, unknown> = {
      customerName,
      customerPhone: (input.customerPhone || '').trim(),
      totalAmount,
      dueDate,
      note: (input.note || '').trim(),
    };

    if (input.saleIds) {
      const uniqueSaleIds = Array.from(
        new Set(input.saleIds.filter((sid) => mongoose.Types.ObjectId.isValid(sid)))
      );

      if (uniqueSaleIds.length === 0) {
        return { success: false, error: 'Please select at least one sale' };
      }

      const existingMap = new Map<string, { saleId: mongoose.Types.ObjectId; invoiceId: string; amount: number; saleDate?: Date }>();
      for (const s of existing.sales || []) {
        existingMap.set(s.saleId.toString(), {
          saleId: new mongoose.Types.ObjectId(s.saleId.toString()),
          invoiceId: s.invoiceId || 'Sale',
          amount: Number(s.amount) || 0,
          saleDate: s.saleDate ? new Date(s.saleDate) : new Date(),
        });
      }

      const missingIds = uniqueSaleIds.filter((sid) => !existingMap.has(sid));
      if (missingIds.length > 0) {
        const matchedSales = await Sale.find(
          { _id: { $in: missingIds } },
          'invoiceId total createdAt'
        ).lean();

        type MatchedSale = {
          _id: { toString(): string };
          invoiceId?: string;
          total?: number;
          createdAt?: Date | string;
        };

        for (const s of matchedSales as unknown as MatchedSale[]) {
          existingMap.set(s._id.toString(), {
            saleId: new mongoose.Types.ObjectId(s._id.toString()),
            invoiceId: s.invoiceId || 'Sale',
            amount: Number(s.total) || 0,
            saleDate: s.createdAt ? new Date(s.createdAt) : new Date(),
          });
        }
      }

      const nextSales = uniqueSaleIds
        .map((sid) => existingMap.get(sid))
        .filter((item): item is NonNullable<typeof item> => Boolean(item));

      if (nextSales.length === 0) {
        return { success: false, error: 'Selected sales could not be found' };
      }

      updateFields.sales = nextSales;
    }

    const updated = await DueReminder.findByIdAndUpdate(
      id,
      { $set: updateFields },
      { new: true }
    ).lean();

    if (!updated) {
      return { success: false, error: 'Due reminder not found' };
    }

    return { success: true, due: mapDueDoc(updated as unknown as LeanDueDoc) };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update due reminder';
    console.error('Error updating due reminder:', error);
    return { success: false, error: message };
  }
}

export async function setDueReminderStatus(id: string, status: 'PENDING' | 'CLEARED') {
  try {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return { success: false, error: 'Invalid reminder ID' };
    }

    await dbConnect();

    const updated = await DueReminder.findByIdAndUpdate(
      id,
      {
        status,
        clearedAt: status === 'CLEARED' ? new Date() : null,
      },
      { new: true }
    ).lean();

    if (!updated) {
      return { success: false, error: 'Due reminder not found' };
    }

    return { success: true, due: mapDueDoc(updated as unknown as LeanDueDoc) };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update status';
    console.error('Error updating due status:', error);
    return { success: false, error: message };
  }
}

export async function deleteDueReminder(id: string) {
  try {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return { success: false, error: 'Invalid reminder ID' };
    }

    await dbConnect();
    const deleted = await DueReminder.findByIdAndDelete(id).lean();
    if (!deleted) {
      return { success: false, error: 'Due reminder not found' };
    }

    return { success: true };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete reminder';
    console.error('Error deleting due reminder:', error);
    return { success: false, error: message };
  }
}
