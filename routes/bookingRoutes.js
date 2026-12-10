/**
 * @swagger
 * /bookings:
 *   post:
 *     tags: [Bookings]
 *     summary: Create a pending equipment booking
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [equipmentId, startDate, endDate]
 *             properties:
 *               equipmentId: { type: string }
 *               startDate: { type: string, format: date }
 *               endDate: { type: string, format: date }
 *               quantity: { type: integer, minimum: 1, default: 1 }
 *     responses:
 *       201: { description: Booking created }
 *       400: { description: Invalid dates or unavailable equipment }
 *       401: { description: Authentication required }
 * /bookings/my:
 *   get:
 *     tags: [Bookings]
 *     summary: List the authenticated customer's bookings
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Customer bookings }
 * /bookings/managed:
 *   get:
 *     tags: [Bookings]
 *     summary: List bookings managed by the authenticated manager
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Managed bookings }
 */

/**
 * @swagger
 * /bookings/{id}:
 *   get:
 *     tags: [Bookings]
 *     summary: Get a booking if authorized
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Booking found }
 *       403: { description: Not authorized to view booking }
 *       404: { description: Booking not found }
 * /bookings/{id}/approve:
 *   patch:
 *     tags: [Bookings]
 *     summary: Approve a pending booking
 *     security:
 *       - bearerAuth: []
 * /bookings/{id}/cancel:
 *   patch:
 *     tags: [Bookings]
 *     summary: Cancel a pending or approved booking
 *     security:
 *       - bearerAuth: []
 * /bookings/{id}/activate:
 *   patch:
 *     tags: [Bookings]
 *     summary: Activate an approved booking
 *     security:
 *       - bearerAuth: []
 * /bookings/{id}/return:
 *   patch:
 *     tags: [Bookings]
 *     summary: Mark an active booking as returned
 *     security:
 *       - bearerAuth: []
 * /bookings/{id}/close:
 *   patch:
 *     tags: [Bookings]
 *     summary: Close a returned booking
 *     security:
 *       - bearerAuth: []
 */

const express = require('express');
const bookingController = require('../controllers/bookingController');
const { protect, restrictTo } = require('../middlewares/auth');

const router = express.Router();

router.use(protect);

router.post('/', bookingController.createBooking);
router.get('/my', bookingController.getMyBookings);
router.get('/managed', restrictTo('manager', 'admin'), bookingController.getManagedBookings);
router.get('/:id', bookingController.getBooking);

router.patch('/:id/approve', restrictTo('manager', 'admin'), bookingController.approveBooking);
router.patch('/:id/cancel', bookingController.cancelBooking);
router.patch('/:id/activate', restrictTo('manager', 'admin'), bookingController.activateBooking);
router.patch('/:id/return', restrictTo('manager', 'admin'), bookingController.returnBooking);
router.patch('/:id/close', restrictTo('manager', 'admin'), bookingController.closeBooking);

module.exports = router;
