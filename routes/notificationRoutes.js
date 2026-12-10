/**
 * @swagger
 * /notifications/rental-alerts:
 *   post:
 *     tags: [Notifications]
 *     summary: Send due-date and overdue rental reminder emails
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Reminder processing summary
 * */

const express = require('express');
const notificationController = require('../controllers/notificationController');
const { protect, restrictTo } = require('../middlewares/auth');

const router = express.Router();

router.use(protect, restrictTo('manager', 'admin'));
router.post('/notifications/rental-alerts', notificationController.sendRentalAlerts);

module.exports = router;
