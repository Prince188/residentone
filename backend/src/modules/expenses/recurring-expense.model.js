const mongoose = require("mongoose");

const recurringExpenseSchema = new mongoose.Schema(
  {
    societyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Society",
      required: true,
      index: true,
    },
    createdById: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    createdByName: {
      type: String,
      default: null,
      trim: true,
    },
    createdByPhone: {
      type: String,
      default: null,
      trim: true,
    },
    createdByRole: {
      type: String,
      default: null,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ["utilities", "salaries", "repairs_amc", "events", "office_supplies", "others"],
      default: "utilities",
    },
    amount: {
      type: Number,
      required: true,
      min: 1,
    },
    billingDay: {
      type: Number,
      required: true,
      min: 1,
      max: 28,
      default: 1,
    },
    paymentMode: {
      type: String,
      enum: ["cash", "bank_transfer", "cheque", "upi"],
      default: "bank_transfer",
    },
    vendorName: {
      type: String,
      trim: true,
      default: "",
    },
    notes: {
      type: String,
      trim: true,
      default: "",
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    startPeriodKey: {
      type: String,
      default: null,
      trim: true,
    },
    lastPostedPeriodKey: {
      type: String,
      default: null,
      trim: true,
    },
    lastPostedAt: {
      type: Date,
      default: null,
    },
    lastPostedExpenseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Expense",
      default: null,
    },
    totalPostedCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

recurringExpenseSchema.index({ societyId: 1, isDeleted: 1, isActive: 1, billingDay: 1 });
recurringExpenseSchema.index({ isDeleted: 1, isActive: 1, billingDay: 1, lastPostedPeriodKey: 1 });

module.exports = mongoose.model("RecurringExpense", recurringExpenseSchema);
