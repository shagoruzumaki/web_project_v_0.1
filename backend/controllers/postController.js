const { Post } = require('../models');

/**
 * POST /api/posts
 * Publish a Give (offer) or Get (request) post.
 */
exports.createPost = async (req, res) => {
  try {
    const { type, title, description, category, durationMinutes, creditValue, neighbourhood, coordinates } = req.body;

    const coords =
      Array.isArray(coordinates) && coordinates.length === 2
        ? coordinates.map(Number)
        : req.user.location?.coordinates;

    if (!coords || coords.length !== 2) {
      return res.status(400).json({ message: 'Valid location coordinates [lng, lat] are required' });
    }

    const post = await Post.create({
      authorId: req.user._id,
      type,
      title,
      description,
      category,
      durationMinutes: durationMinutes ?? 20,
      creditValue: creditValue ?? 1,
      neighbourhood: neighbourhood ?? req.user.neighbourhood ?? '',
      location: { type: 'Point', coordinates: coords },
    });

    await post.populate('authorId', 'name avatarUrl neighbourhood completedExchanges trustBadges');
    res.status(201).json({ post });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

/**
 * GET /api/posts
 * Browse or search posts with optional geospatial radius, type, category, and micro-task filters.
 */
exports.getPosts = async (req, res) => {
  try {
    const { type, category, micro, status = 'open', q, lng, lat, radiusKm = 5 } = req.query;

    const filter = {};
    if (status && status !== 'all') filter.status = status;
    if (type && ['give', 'get'].includes(type)) filter.type = type;
    if (category && category !== 'all') filter.category = category;
    if (micro === 'true') filter.isMicroTask = true;

    if (q && q.trim()) {
      const regex = new RegExp(q.trim(), 'i');
      filter.$or = [{ title: regex }, { description: regex }, { neighbourhood: regex }];
    }

    if (lng !== undefined && lat !== undefined && !Number.isNaN(Number(lng)) && !Number.isNaN(Number(lat))) {
      const earthRadiusKm = 6378.1;
      filter.location = {
        $geoWithin: {
          $centerSphere: [[Number(lng), Number(lat)], Number(radiusKm) / earthRadiusKm],
        },
      };
    }

    const posts = await Post.find(filter)
      .populate('authorId', 'name avatarUrl neighbourhood completedExchanges microVolunteeringCount trustBadges')
      .sort({ createdAt: -1 })
      .limit(100);

    res.json({ count: posts.length, posts });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * GET /api/posts/:id
 */
exports.getPostById = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id).populate(
      'authorId',
      'name avatarUrl neighbourhood skillsOffered skillsWanted completedExchanges trustBadges'
    );
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }
    res.json({ post });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * PUT /api/posts/:id
 */
exports.updatePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }
    if (post.authorId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only the post author can update this post' });
    }

    const editable = ['title', 'description', 'category', 'durationMinutes', 'creditValue', 'neighbourhood', 'status'];
    editable.forEach((field) => {
      if (req.body[field] !== undefined) post[field] = req.body[field];
    });

    if (Array.isArray(req.body.coordinates) && req.body.coordinates.length === 2) {
      post.location = { type: 'Point', coordinates: req.body.coordinates.map(Number) };
    }

    await post.save();
    res.json({ post });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

/**
 * DELETE /api/posts/:id
 */
exports.deletePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }
    const isOwner = post.authorId.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to delete this post' });
    }

    await post.deleteOne();
    res.json({ message: 'Post deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
