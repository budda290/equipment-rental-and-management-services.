/**
 * @swagger
 * /analytics/monthly-revenue:
 *   get:
 *     tags: [Analytics]
 *     summary: Monthly revenue for the manager or all managers for admin
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: year, schema: { type: integer, example: 2026 } }
 *     responses:
 *       200: { description: Monthly revenue report }
 *
 * /analytics/most-rented:
 *   get:
 *     tags: [Analytics]
 *     summary: Most-rented equipment
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: limit, schema: { type: integer, minimum: 1, default: 10 } }
 *     responses:
 *       200: { description: Most-rented equipment report }
 *
 * /analytics/utilization:
 *   get:
 *     tags: [Analytics]
 *     summary: Equipment utilization rate over a date range
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: startDate, schema: { type: string, format: date } }
 *       - { in: query, name: endDate, schema: { type: string, format: date } }
 *     responses:
 *       200: { description: Equipment utilization report }
 */

const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { protect, restrictTo } = require('../middlewares/auth');

const router = express.Router();

// These routers share the /api/v1 mount with the review routes, so the role
// check must be per route. A router-level router.use(restrictTo(...)) would
// also block customers from /reviews and turn unknown URLs into 403s.
const staff = [protect, restrictTo('manager', 'admin')];
router.get('/analytics/monthly-revenue', ...staff, analyticsController.monthlyRevenue);
router.get('/analytics/most-rented', ...staff, analyticsController.mostRentedEquipment);
router.get('/analytics/utilization', ...staff, analyticsController.utilizationRate);

module.exports = router;
