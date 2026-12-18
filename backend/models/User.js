const mongoose = require('mongoose');

/**
 * User schema representing a Kindred neighbour/member.
 * Includes GeoJSON Point location with a 2dsphere index for hyperlocal discovery,
 * skill arrays, Time Credit balance, and Community Trust metrics.
 */
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: 80,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false,
    },
    bio: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    avatarUrl: {
      type: String,
      default: '',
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
        default: [0, 0],
        validate: {
          validator: (coords) => Array.isArray(coords) && coords.length === 2,
          message: 'Location coordinates must be [longitude, latitude]',
        },
      },
    },
    skillsOffered: {
      type: [String],
      default: [],
    },
    skillsWanted: {
      type: [String],
      default: [],
    },
    timeCredits: {
      type: Number,
      default: 2, // Starter Time Credits so new members can request initial help
      min: 0,
    },
    completedExchanges: {
      type: Number,
      default: 0,
      min: 0,
    },
    microVolunteeringCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    trustBadges: {
      type: [String],
      default: [],
    },
    role: {
      type: String,
      enum: ['member', 'admin'],
      default: 'member',
    },
  },
  { timestamps: true }
);

userSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('User', userSchema);
