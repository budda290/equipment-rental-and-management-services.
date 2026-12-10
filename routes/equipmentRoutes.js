/**
 * @swagger
 * /equipment:
 *   get:
 *     tags: [Equipment]
 *     summary: Browse and search equipment
 *     parameters:
 *       - { in: query, name: category, schema: { type: string } }
 *       - { in: query, name: availabilityStatus, schema: { type: string } }
 *       - in: query
 *         name: "dailyRate[lte]"
 *         schema:
 *           type: number
 *       - { in: query, name: sort, schema: { type: string, example: "dailyRate,-createdAt" } }
 *       - { in: query, name: page, schema: { type: integer, minimum: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, minimum: 1 } }
 *       - { in: query, name: fields, schema: { type: string, example: "name,dailyRate,category" } }
 *     responses:
 *       200: { description: Equipment list }
 *   post:
 *     tags: [Equipment]
 *     summary: Create equipment
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, description, category, dailyRate, deposit]
 *             properties:
 *               name: { type: string }
 *               description: { type: string }
 *               category: { type: string, enum: [construction, power-tools, gardening, events, vehicles, audio-visual, other] }
 *               specifications: { type: object }
 *               images: { type: array, items: { type: string } }
 *               dailyRate: { type: number, minimum: 0 }
 *               deposit: { type: number, minimum: 0 }
 *               quantity: { type: integer, minimum: 1, default: 1 }
 *               availabilityStatus: { type: string, enum: [available, maintenance, unavailable] }
 *     responses:
 *       201: { description: Equipment created }
 *       401: { description: Authentication required }
 *       403: { description: Manager or admin role required }
 */

/**
 * @swagger
 * /equipment/{id}:
 *   get:
 *     tags: [Equipment]
 *     summary: Get equipment details
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Equipment found }
 *       404: { description: Equipment not found }
 *   patch:
 *     tags: [Equipment]
 *     summary: Update owned equipment
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Equipment updated }
 *       403: { description: Not the equipment manager or admin }
 *       404: { description: Equipment not found }
 *   delete:
 *     tags: [Equipment]
 *     summary: Deactivate owned equipment
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       204: { description: Equipment deactivated }
 *       403: { description: Not the equipment manager or admin }
 *       404: { description: Equipment not found }
 */

const express = require('express');
const equipmentController = require('../controllers/equipmentController');
const { protect, restrictTo } = require('../middlewares/auth');

const router = express.Router();

router.get('/', equipmentController.getAllEquipment);
router.get('/:id', equipmentController.getEquipment);

router.use(protect);
router.post('/', restrictTo('manager', 'admin'), equipmentController.createEquipment);
router.patch('/:id', restrictTo('manager', 'admin'), equipmentController.updateEquipment);
router.delete('/:id', restrictTo('manager', 'admin'), equipmentController.deleteEquipment);

module.exports = router;
