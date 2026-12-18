const { User, Endorsement } = require('../models');

/**
 * GET /api/users/:id
 * Public neighbour profile with skills, Time Credits, and Community Trust endorsements.
 */
exports.getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-passwordHash');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const endorsements = await Endorsement.find({ toUserId: user._id })
      .populate('fromUserId', 'name avatarUrl')
      .sort({ createdAt: -1 })
      .limit(20);

    res.json({ user, endorsements });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * PUT /api/users/profile
 * Update the authenticated user's profile, skills, or neighbourhood coordinates.
 */
exports.updateProfile = async (req, res) => {
  try {
    const { name, bio, avatarUrl, neighbourhood, coordinates, skillsOffered, skillsWanted } = req.body;

    const updates = {};
    if (name !== undefined) updates.name = name;
    if (bio !== undefined) updates.bio = bio;
    if (avatarUrl !== undefined) updates.avatarUrl = avatarUrl;
    if (neighbourhood !== undefined) updates.neighbourhood = neighbourhood;
    if (Array.isArray(skillsOffered)) updates.skillsOffered = skillsOffered;
    if (Array.isArray(skillsWanted)) updates.skillsWanted = skillsWanted;
    if (Array.isArray(coordinates) && coordinates.length === 2) {
      updates.location = {
        type: 'Point',
        coordinates: coordinates.map(Number),
      };
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    }).select('-passwordHash');

    res.json({ user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
