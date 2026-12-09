import mongoose from 'mongoose';

const itemSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['lost', 'found'],
      required: [true, 'Item report type (lost or found) is required'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Item name/title is required'],
      trim: true,
      maxlength: 120,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      enum: [
        'Electronics',
        'Wallets & Cards',
        'Keys',
        'Bags & Luggage',
        'Jewelry & Watches',
        'Documents & IDs',
        'Clothing & Accessories',
        'Eyewear',
        'Pets',
        'Other',
      ],
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: 2000,
    },
    identifyingFeatures: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    // Private details used strictly by OwnershipVerificationAgent & admins — never exposed publicly
    privateDetails: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },
    // Exact storage location for found items is withheld until ownership verification succeeds
    secureStorageNote: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    imageUrl: {
      type: String,
      default: '',
    },
    imageMimeType: {
      type: String,
      default: '',
    },
    aiAnalysis: {
      analyzed: { type: Boolean, default: false },
      provider: { type: String, default: 'none' },
      detectedCategory: { type: String, default: '' },
      colors: [{ type: String }],
      brand: { type: String, default: '' },
      shape: { type: String, default: '' },
      condition: { type: String, default: '' },
      visibleText: { type: String, default: '' },
      distinguishingMarks: [{ type: String }],
      tags: [{ type: String }],
      visualSummary: { type: String, default: '' },
      confidenceNote: { type: String, default: '' },
      errorMessage: { type: String, default: '' },
    },
    embedding: {
      type: [Number],
      default: [],
      select: false,
    },
    dateTime: {
      type: Date,
      required: [true, 'Date and time are required'],
    },
    location: {
      address: { type: String, required: [true, 'Location is required'], trim: true },
      city: { type: String, trim: true, default: '' },
      area: { type: String, trim: true, default: '' },
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },
    status: {
      type: String,
      enum: ['open', 'matched', 'verification_pending', 'confirmed', 'recovered', 'archived'],
      default: 'open',
      index: true,
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    suspiciousFlags: [
      {
        flaggedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        reason: { type: String, trim: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

itemSchema.index({ title: 'text', description: 'text', identifyingFeatures: 'text', 'location.address': 'text' });

export const Item = mongoose.model('Item', itemSchema);
