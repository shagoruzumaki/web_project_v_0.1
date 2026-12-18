const mongoose = require('mongoose');

/**
 * Post schema for Kindred's "Give or Get" neighbourhood feed & map pins.
 * Supports 10-30 minute micro-volunteering tasks and 2dsphere geospatial queries.
 */
const postSchema = new mongoose.Schema(
  {
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['give', 'get'],
      required: [true, 'Post type ("give" or "get") is required'],
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: 1000,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: [
        'Tech & Repair',
        'Tutoring & Skills',
        'Moving & Errands',
        'Home & Garden',
        'Pet & Plant Care',
        'Creative & Music',
        'Other',
      ],
    },
    durationMinutes: {
      type: Number,
      required: true,
      min: 5,
      max: 480,
      default: 20,
    },
    isMicroTask: {
      type: Boolean,
      default: function () {
        return this.durationMinutes <= 30;
      },
    },
    creditValue: {
      type: Number,
      required: true,
      min: 1,
      max: 10,
      default: 1,
    },
    neighbourhood: {
      type: String,
      trim: true,
      default: '',
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      // [longitude, latitude]
      coordinates: {
        type: [Number],
        required: [true, 'Location coordinates [lng, lat] are required'],
        validate: {
          validator: (coords) => Array.isArray(coords) && coords.length === 2,
          message: 'Location coordinates must be [longitude, latitude]',
        },
      },
    },
    status: {
      type: String,
      enum: ['open', 'matched', 'completed', 'cancelled'],
      default: 'open',
      index: true,
    },
  },
  { timestamps: true }
);

postSchema.index({ location: '2dsphere' });

// Keep isMicroTask synchronized with durationMinutes (10-30 min micro-volunteering)
postSchema.pre('save', function (next) {
  this.isMicroTask = this.durationMinutes <= 30;
  next();
});

module.exports = mongoose.model('Post', postSchema);
