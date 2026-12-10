/**
 * @swagger
 * /health:
 *   get:
 *     tags:
 *       - Health
 *     summary: Check API health
 *     responses:
 *       200:
 *         description: API is available
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Health'
 */

const express = require('express');

const router = express.Router();

router.get('/', (req, res) => {
  res.status(200).json({
    status: 'success',
    data: {
      status: 'ok',
      environment: process.env.NODE_ENV
    }
  });
});

module.exports = router;
