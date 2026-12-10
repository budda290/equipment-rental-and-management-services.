/**
 * @swagger
 * /maintenance:
 *   get:
 *     tags: [Maintenance]
 *     summary: List maintenance managed by the authenticated manager or all records for admin
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Maintenance records }
 *   post:
 *     tags: [Maintenance]
 *     summary: Schedule equipment maintenance
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [equipment, title, startDate, endDate]
 *             properties:
 *               equipment: { type: string }
 *               title: { type: string }
 *               description: { type: string }
 *               startDate: { type: string, format: date-time }
 *               endDate: { type: string, format: date-time }
 *               cost: { type: number, minimum: 0 }
 * /maintenance/{id}:
 *   patch:
 *     tags: [Maintenance]
 *     summary: Update or complete a maintenance record
 *     security:
 *       - bearerAuth: []
 *   delete:
 *     tags: [Maintenance]
 *     summary: Cancel a maintenance record
 *     security:
 *       - bearerAuth: []
 *
 * /damage-reports:
 *   get:
 *     tags: [Damage Reports]
 *     summary: List damage reports visible to manager or admin
 *     security:
 *       - bearerAuth: []
 *   post:
 *     tags: [Damage Reports]
 *     summary: Report equipment damage
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [equipment, title, description]
 *             properties:
 *               equipment: { type: string }
 *               booking: { type: string }
 *               title: { type: string }
 *               description: { type: string }
 *               severity: { type: string, enum: [minor, moderate, severe] }
 *               repairCost: { type: number, minimum: 0 }
 * /damage-reports/{id}:
 *   patch:
 *     tags: [Damage Reports]
 *     summary: Update or resolve a damage report
 *     security:
 *       - bearerAuth: []
 */

const express = require('express');
const maintenanceController = require('../controllers/maintenanceController');
const { protect, restrictTo } = require('../middlewares/auth');

const router = express.Router();

router.use(protect, restrictTo('manager', 'admin'));

router.get('/maintenance', maintenanceController.getMaintenance);
router.post('/maintenance', maintenanceController.createMaintenance);
router.patch('/maintenance/:id', maintenanceController.updateMaintenance);
router.delete('/maintenance/:id', maintenanceController.deleteMaintenance);

router.get('/damage-reports', maintenanceController.getDamageReports);
router.post('/damage-reports', maintenanceController.createDamageReport);
router.patch('/damage-reports/:id', maintenanceController.updateDamageReport);

module.exports = router;
