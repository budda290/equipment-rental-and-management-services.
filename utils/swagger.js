const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Equipment Rental and Management Services API',
      version: '1.0.0',
      description: 'REST API for equipment rental management'
    },
    servers: [{ url: '/api/v1', description: 'API v1' }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT'
        }
      },
      schemas: {
        Error: {
          type: 'object',
          properties: {
            status: { type: 'string', example: 'fail' },
            message: { type: 'string', example: 'An error occurred' }
          }
        },
        Health: {
          type: 'object',
          properties: {
            status: { type: 'string', example: 'success' },
            data: {
              type: 'object',
              properties: {
                status: { type: 'string', example: 'ok' },
                environment: { type: 'string', example: 'development' }
              }
            }
          }
        },
        AuthResponse: {
          type: 'object',
          properties: {
            status: { type: 'string', example: 'success' },
            token: { type: 'string' },
            data: {
              type: 'object',
              properties: {
                user: { $ref: '#/components/schemas/User' }
              }
            }
          }
        },
        User: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            email: { type: 'string', format: 'email' },
            role: { type: 'string', enum: ['customer', 'manager', 'admin'] }
          }
        },
        Analytics: {
          type: 'object',
          properties: {
            year: { type: 'integer' },
            periodDays: { type: 'integer' },
            utilizationRate: { type: 'number', minimum: 0, maximum: 100 }
          }
        },
        Review: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            rating: { type: 'integer', minimum: 1, maximum: 5 },
            comment: { type: 'string' },
            createdAt: { type: 'string', format: 'date-time' }
          }
        },
        Maintenance: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            title: { type: 'string' },
            description: { type: 'string' },
            startDate: { type: 'string', format: 'date-time' },
            endDate: { type: 'string', format: 'date-time' },
            status: { type: 'string', enum: ['scheduled', 'in-progress', 'completed', 'cancelled'] },
            cost: { type: 'number', minimum: 0 }
          }
        },
        DamageReport: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            title: { type: 'string' },
            description: { type: 'string' },
            severity: { type: 'string', enum: ['minor', 'moderate', 'severe'] },
            status: { type: 'string', enum: ['reported', 'investigating', 'repairing', 'resolved'] },
            repairCost: { type: 'number', minimum: 0 }
          }
        },
        Booking: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            startDate: { type: 'string', format: 'date-time' },
            endDate: { type: 'string', format: 'date-time' },
            quantity: { type: 'integer', minimum: 1 },
            rentalDays: { type: 'integer', minimum: 1 },
            dailyRate: { type: 'number', minimum: 0 },
            deposit: { type: 'number', minimum: 0 },
            rentalAmount: { type: 'number', minimum: 0 },
            totalAmount: { type: 'number', minimum: 0 },
            lateFeePerDay: { type: 'number', minimum: 0 },
            lateDays: { type: 'integer', minimum: 0 },
            lateFee: { type: 'number', minimum: 0 },
            status: { type: 'string', enum: ['pending', 'approved', 'active', 'returned', 'closed', 'cancelled'] }
          }
        },
        Equipment: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            description: { type: 'string' },
            category: { type: 'string', enum: ['construction', 'power-tools', 'gardening', 'events', 'vehicles', 'audio-visual', 'other'] },
            specifications: { type: 'object', additionalProperties: true },
            images: { type: 'array', items: { type: 'string', format: 'uri' } },
            dailyRate: { type: 'number' },
            deposit: { type: 'number' },
            quantity: { type: 'integer', minimum: 1 },
            availabilityStatus: { type: 'string', enum: ['available', 'maintenance', 'unavailable'] },
            manager: { $ref: '#/components/schemas/User' }
          }
        }
      }
    }
  },
  apis: ['./routes/*.js']
};

module.exports = swaggerJsdoc(options);
