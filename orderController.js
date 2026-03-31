const orderDatabase = require('../models/orderDatabase');
const {
  validatePagination,
  validateFilters,
  buildPaginationMetadata
} = require('../utils/validation');

/**
 * Get all orders with pagination and filtering
 * @route GET /api/orders
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
async function getOrders(req, res) {
  try {
    // Validate and parse pagination parameters
    const { page, limit, offset } = validatePagination(req.query);

    // Validate and parse filter parameters
    const filters = validateFilters(req.query);

    // Fetch orders from database
    const { data, total } = await orderDatabase.find(filters, { offset, limit });

    // Build pagination metadata
    const pagination = buildPaginationMetadata(total, page, limit);

    // Send response
    res.status(200).json({
      success: true,
      data,
      pagination
    });
  } catch (error) {
    // Handle validation errors
    if (error.name === 'ValidationError') {
      return res.status(error.statusCode || 400).json({
        success: false,
        error: error.message
      });
    }

    // Handle unexpected errors
    console.error('Error fetching orders:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
}

/**
 * Get single order by ID
 * @route GET /api/orders/:id
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
async function getOrderById(req, res) {
  try {
    const order = await orderDatabase.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        error: 'Order not found'
      });
    }

    res.status(200).json({
      success: true,
      data: order
    });
  } catch (error) {
    console.error('Error fetching order:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
}

/**
 * Create new order
 * @route POST /api/orders
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
async function createOrder(req, res) {
  try {
    const { customerId, status, amount, items } = req.body;

    // Basic validation
    if (!customerId || !status || !amount || !items) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: customerId, status, amount, items'
      });
    }

    const newOrder = await orderDatabase.create(req.body);

    res.status(201).json({
      success: true,
      data: newOrder
    });
  } catch (error) {
    console.error('Error creating order:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
}

module.exports = {
  getOrders,
  getOrderById,
  createOrder
};