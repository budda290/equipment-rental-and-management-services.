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

// These routers share the /api/v1 mount with the review routes, so the role
// check must be per route. A router-level router.use(restrictTo(...)) would
// also block customers from /reviews and turn unknown URLs into 403s.
const staff = [protect, restrictTo('manager', 'admin')];
router.post('/notifications/rental-alerts', ...staff, notificationController.sendRentalAlerts);

module.exports = router;
