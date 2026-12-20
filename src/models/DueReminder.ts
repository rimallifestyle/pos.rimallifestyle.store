import mongoose, { Schema, Document } from 'mongoose';

export interface IDueSaleSnapshot {
  saleId: mongoose.Types.ObjectId;
  invoiceId: string;
  amount: number;
  saleDate?: Date;
}

export interface IDueReminder extends Document {
  customerName: string;
  customerPhone?: string;
  sales: IDueSaleSnapshot[];
  totalAmount: number;
  dueDate: Date;
  note?: string;
  status: 'PENDING' | 'CLEARED';
  clearedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const DueSaleSnapshotSchema = new Schema(
  {
    saleId: { type: Schema.Types.ObjectId, ref: 'Sale', required: true },
    invoiceId: { type: String, required: true },
    amount: { type: Number, required: true, default: 0 },
    saleDate: { type: Date },
  },
  { _id: false }
);

/**
 * Standalone reminder record for pending/due customer payments.
 * Intentionally decoupled from the Sale collection so adding or clearing
 * due reminders NEVER affects sales totals, revenue, trends, or reports.
 */
const DueReminderSchema: Schema = new Schema(
  {
    customerName: { type: String, required: true, trim: true },
    customerPhone: { type: String, trim: true, default: '' },
    sales: { type: [DueSaleSnapshotSchema], default: [] },
    totalAmount: { type: Number, required: true, min: 0 },
    dueDate: { type: Date, required: true },
    note: { type: String, trim: true, default: '' },
    status: { type: String, enum: ['PENDING', 'CLEARED'], default: 'PENDING' },
    clearedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

DueReminderSchema.index({ status: 1, dueDate: 1 });

export default mongoose.models.DueReminder ||
  mongoose.model<IDueReminder>('DueReminder', DueReminderSchema);
