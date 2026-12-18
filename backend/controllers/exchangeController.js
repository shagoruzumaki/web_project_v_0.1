const { Exchange, Post, User, Endorsement } = require('../models');

/**
 * POST /api/exchanges
 * Initiate a help exchange on an open Give or Get post.
 */
exports.createExchange = async (req, res) => {
  try {
    const { postId } = req.body;
    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }
    if (post.status !== 'open') {
      return res.status(400).json({ message: 'This post is no longer open for new exchanges' });
    }
    if (post.authorId.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot start an exchange on your own post' });
    }

    const helperId = post.type === 'give' ? post.authorId : req.user._id;
    const requesterId = post.type === 'give' ? req.user._id : post.authorId;

    const requester = await User.findById(requesterId);
    if (!requester || requester.timeCredits < post.creditValue) {
      return res.status(400).json({ message: 'Requester does not have enough Time Credits for this exchange' });
    }

    const existing = await Exchange.findOne({
      postId: post._id,
      helperId,
      requesterId,
      status: { $in: ['pending', 'accepted'] },
    });
    if (existing) {
      return res.status(409).json({ message: 'An active exchange already exists for this post' });
    }

    const exchange = await Exchange.create({
      postId: post._id,
      helperId,
      requesterId,
      creditsAmount: post.creditValue,
    });

    await exchange.populate([
      { path: 'postId', select: 'title type category durationMinutes creditValue isMicroTask' },
      { path: 'helperId', select: 'name avatarUrl completedExchanges' },
      { path: 'requesterId', select: 'name avatarUrl completedExchanges' },
    ]);

    res.status(201).json({ exchange });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * GET /api/exchanges/mine
 * List all exchanges where the current user is helper or requester.
 */
exports.getMyExchanges = async (req, res) => {
  try {
    const exchanges = await Exchange.find({
      $or: [{ helperId: req.user._id }, { requesterId: req.user._id }],
    })
      .populate('postId', 'title type category durationMinutes creditValue isMicroTask status')
      .populate('helperId', 'name avatarUrl completedExchanges')
      .populate('requesterId', 'name avatarUrl completedExchanges')
      .sort({ updatedAt: -1 });

    res.json({ exchanges });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * PATCH /api/exchanges/:id/accept
 * Post author accepts a pending exchange, marking the post as matched.
 */
exports.acceptExchange = async (req, res) => {
  try {
    const exchange = await Exchange.findById(req.params.id).populate('postId');
    if (!exchange) {
      return res.status(404).json({ message: 'Exchange not found' });
    }
    if (exchange.postId.authorId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only the post author can accept this exchange' });
    }
    if (exchange.status !== 'pending') {
      return res.status(400).json({ message: 'Only pending exchanges can be accepted' });
    }

    exchange.status = 'accepted';
    await exchange.save();

    await Post.findByIdAndUpdate(exchange.postId._id, { status: 'matched' });
    res.json({ exchange });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * PATCH /api/exchanges/:id/confirm
 * Helper or requester confirms completion. Once both confirm, Time Credits transfer
 * and Community Trust counts are updated.
 */
exports.confirmCompletion = async (req, res) => {
  try {
    const exchange = await Exchange.findById(req.params.id).populate('postId');
    if (!exchange) {
      return res.status(404).json({ message: 'Exchange not found' });
    }
    if (!['pending', 'accepted'].includes(exchange.status)) {
      return res.status(400).json({ message: 'Exchange is already completed or cancelled' });
    }

    const userId = req.user._id.toString();
    const isHelper = exchange.helperId.toString() === userId;
    const isRequester = exchange.requesterId.toString() === userId;

    if (!isHelper && !isRequester) {
      return res.status(403).json({ message: 'Not a participant in this exchange' });
    }

    if (isHelper) exchange.helperConfirmed = true;
    if (isRequester) exchange.requesterConfirmed = true;

    let creditsTransferred = false;

    if (exchange.helperConfirmed && exchange.requesterConfirmed) {
      const requester = await User.findById(exchange.requesterId);
      if (!requester || requester.timeCredits < exchange.creditsAmount) {
        return res.status(400).json({ message: 'Requester has insufficient Time Credits to complete' });
      }

      await User.findByIdAndUpdate(exchange.requesterId, {
        $inc: { timeCredits: -exchange.creditsAmount, completedExchanges: 1 },
      });

      const helperInc = {
        timeCredits: exchange.creditsAmount,
        completedExchanges: 1,
      };
      if (exchange.postId?.isMicroTask) {
        helperInc.microVolunteeringCount = 1;
      }
      await User.findByIdAndUpdate(exchange.helperId, { $inc: helperInc });

      exchange.status = 'completed';
      exchange.completedAt = new Date();
      await Post.findByIdAndUpdate(exchange.postId._id, { status: 'completed' });
      creditsTransferred = true;
    }

    await exchange.save();
    res.json({ exchange, creditsTransferred });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * PATCH /api/exchanges/:id/cancel
 */
exports.cancelExchange = async (req, res) => {
  try {
    const exchange = await Exchange.findById(req.params.id);
    if (!exchange) {
      return res.status(404).json({ message: 'Exchange not found' });
    }

    const userId = req.user._id.toString();
    if (exchange.helperId.toString() !== userId && exchange.requesterId.toString() !== userId) {
      return res.status(403).json({ message: 'Not a participant in this exchange' });
    }
    if (exchange.status === 'completed') {
      return res.status(400).json({ message: 'Completed exchanges cannot be cancelled' });
    }

    exchange.status = 'cancelled';
    await exchange.save();

    await Post.findByIdAndUpdate(exchange.postId, { status: 'open' });
    res.json({ exchange });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * POST /api/exchanges/:id/endorse
 * Leave a Community Trust badge & note after an exchange is completed.
 */
exports.endorseExchange = async (req, res) => {
  try {
    const exchange = await Exchange.findById(req.params.id);
    if (!exchange) {
      return res.status(404).json({ message: 'Exchange not found' });
    }
    if (exchange.status !== 'completed') {
      return res.status(400).json({ message: 'You can only endorse after the exchange is completed' });
    }

    const fromId = req.user._id.toString();
    let toUserId;
    if (exchange.helperId.toString() === fromId) {
      toUserId = exchange.requesterId;
    } else if (exchange.requesterId.toString() === fromId) {
      toUserId = exchange.helperId;
    } else {
      return res.status(403).json({ message: 'Not a participant in this exchange' });
    }

    const { badge = 'Reliable Neighbour', note = '' } = req.body;
    const endorsement = await Endorsement.create({
      exchangeId: exchange._id,
      fromUserId: req.user._id,
      toUserId,
      badge,
      note,
    });

    await User.findByIdAndUpdate(toUserId, {
      $addToSet: { trustBadges: endorsement.badge },
    });

    res.status(201).json({ endorsement });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'You have already endorsed this exchange' });
    }
    res.status(400).json({ message: err.message });
  }
};
