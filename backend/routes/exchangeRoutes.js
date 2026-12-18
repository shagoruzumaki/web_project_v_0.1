const express = require('express');
const {
  createExchange,
  getMyExchanges,
  acceptExchange,
  confirmCompletion,
  cancelExchange,
  endorseExchange,
} = require('../controllers/exchangeController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.post('/', createExchange);
router.get('/mine', getMyExchanges);
router.patch('/:id/accept', acceptExchange);
router.patch('/:id/confirm', confirmCompletion);
router.patch('/:id/cancel', cancelExchange);
router.post('/:id/endorse', endorseExchange);

module.exports = router;
