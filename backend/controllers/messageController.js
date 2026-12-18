const { Message, Exchange } = require('../models');

async function verifyParticipant(exchangeId, userId) {
  const exchange = await Exchange.findById(exchangeId);
  if (!exchange) return { error: { status: 404, message: 'Exchange not found' } };

  const uid = userId.toString();
  const isMember = exchange.helperId.toString() === uid || exchange.requesterId.toString() === uid;
  if (!isMember) return { error: { status: 403, message: 'Not authorized to access messages for this exchange' } };

  return { exchange };
}

/**
 * GET /api/messages/:exchangeId
 */
exports.getMessages = async (req, res) => {
  try {
    const check = await verifyParticipant(req.params.exchangeId, req.user._id);
    if (check.error) {
      return res.status(check.error.status).json({ message: check.error.message });
    }

    const messages = await Message.find({ exchangeId: req.params.exchangeId })
      .populate('senderId', 'name avatarUrl')
      .sort({ createdAt: 1 });

    res.json({ messages });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * POST /api/messages/:exchangeId
 */
exports.sendMessage = async (req, res) => {
  try {
    const check = await verifyParticipant(req.params.exchangeId, req.user._id);
    if (check.error) {
      return res.status(check.error.status).json({ message: check.error.message });
    }

    const { text } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ message: 'Message text is required' });
    }

    const message = await Message.create({
      exchangeId: req.params.exchangeId,
      senderId: req.user._id,
      text: text.trim(),
    });

    await message.populate('senderId', 'name avatarUrl');
    res.status(201).json({ message });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
