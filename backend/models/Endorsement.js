const mongoose = require('mongoose');

/**
 * Endorsement schema for Kindred's Community Trust system.
 * Grounded in completed exchanges and qualitative badges/notes rather than star ratings.
 */
const endorsementSchema = new mongoose.Schema(
  {
    exchangeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exchange',
      required: true,
    },
    fromUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    toUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    badge: {
      type: String,
      enum: ['Reliable Neighbour', 'Quick Helper', 'Great Teacher', 'Kind & Patient'],
      default: 'Reliable Neighbour',
    },
    note: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
  },
  { timestamps: true }
);

// Prevent duplicate endorsements from the same user for the same exchange
endorsementSchema.index({ exchangeId: 1, fromUserId: 1 }, { unique: true });

module.exports = mongoose.model('Endorsement', endorsementSchema);
