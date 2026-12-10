/**
 * @swagger
 * /equipment/{equipmentId}/reviews:
 *   get:
 *     tags: [Reviews]
 *     summary: List public reviews for equipment
 *     parameters:
 *       - { in: path, name: equipmentId, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Equipment reviews }
 *
 * /reviews:
 *   post:
 *     tags: [Reviews]
 *     summary: Create a review for an eligible returned or closed booking
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [equipmentId, bookingId, rating, comment]
 *             properties:
 *               equipmentId: { type: string }
 *               bookingId: { type: string }
 *               rating: { type: integer, minimum: 1, maximum: 5 }
 *               comment: { type: string, minLength: 5, maxLength: 1000 }
 *     responses:
 *       201: { description: Review created }
 *       400: { description: Ineligible booking or duplicate review }
 *
 * /reviews/{id}:
 *   patch:
 *     tags: [Reviews]
 *     summary: Update a customer's own review
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *   delete:
 *     tags: [Reviews]
 *     summary: Delete a customer's own review
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 */

const express = require('express');
const reviewController = require('../controllers/reviewController');
const { protect } = require('../middlewares/auth');

const router = express.Router();

router.get('/equipment/:equipmentId/reviews', reviewController.getEquipmentReviews);

router.use(protect);
router.post('/reviews', reviewController.createReview);
router.patch('/reviews/:id', reviewController.updateReview);
router.delete('/reviews/:id', reviewController.deleteReview);

module.exports = router;
