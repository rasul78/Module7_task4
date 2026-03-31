const VALID_STATUSES = ['pending', 'completed', 'shipped', 'cancelled'];
const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 10;
const DEFAULT_PAGE = 1;

class ValidationError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = statusCode;
  }
}

/**
 * Validate and parse pagination parameters
 * @param {Object} query - Query parameters from request
 * @returns {Object} Validated pagination parameters
 */
function validatePagination(query) {
  const page = parseInt(query.page) || DEFAULT_PAGE;
  let limit = parseInt(query.limit) || DEFAULT_LIMIT;

  // Validate page number
  if (page < 1) {
    throw new ValidationError('Page number must be greater than 0');
  }

  // Validate and cap limit
  if (limit < 1) {
    throw new ValidationError('Limit must be greater than 0');
  }

  if (limit > MAX_LIMIT) {
    limit = MAX_LIMIT;
  }

  const offset = (page - 1) * limit;

  return {
    page,
    limit,
    offset
  };
}

/**
 * Validate and parse filter parameters
 * @param {Object} query - Query parameters from request
 * @returns {Object} Validated filter parameters
 */
function validateFilters(query) {
  const filters = {};

  // Validate status
  if (query.status) {
    const status = query.status.toLowerCase();
    if (!VALID_STATUSES.includes(status)) {
      throw new ValidationError(
        `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}`
      );
    }
    filters.status = status;
  }

  // Validate amount range
  if (query.minAmount !== undefined) {
    const minAmount = parseFloat(query.minAmount);
    if (isNaN(minAmount) || minAmount < 0) {
      throw new ValidationError('minAmount must be a non-negative number');
    }
    filters.minAmount = minAmount;
  }

  if (query.maxAmount !== undefined) {
    const maxAmount = parseFloat(query.maxAmount);
    if (isNaN(maxAmount) || maxAmount < 0) {
      throw new ValidationError('maxAmount must be a non-negative number');
    }
    filters.maxAmount = maxAmount;
  }

  // Validate amount range logic
  if (filters.minAmount !== undefined && filters.maxAmount !== undefined) {
    if (filters.minAmount > filters.maxAmount) {
      throw new ValidationError('minAmount cannot be greater than maxAmount');
    }
  }

  // Validate date range
  if (query.startDate) {
    const startDate = new Date(query.startDate);
    if (isNaN(startDate.getTime())) {
      throw new ValidationError('startDate must be a valid ISO 8601 date');
    }
    filters.startDate = query.startDate;
  }

  if (query.endDate) {
    const endDate = new Date(query.endDate);
    if (isNaN(endDate.getTime())) {
      throw new ValidationError('endDate must be a valid ISO 8601 date');
    }
    filters.endDate = query.endDate;
  }

  // Validate date range logic
  if (filters.startDate && filters.endDate) {
    if (new Date(filters.startDate) > new Date(filters.endDate)) {
      throw new ValidationError('startDate cannot be after endDate');
    }
  }

  return filters;
}

/**
 * Build pagination metadata for response
 * @param {number} total - Total number of items
 * @param {number} page - Current page number
 * @param {number} limit - Items per page
 * @returns {Object} Pagination metadata
 */
function buildPaginationMetadata(total, page, limit) {
  const totalPages = Math.ceil(total / limit);
  const hasNextPage = page < totalPages;
  const hasPrevPage = page > 1;

  return {
    total,
    page,
    limit,
    totalPages,
    hasNextPage,
    hasPrevPage
  };
}

module.exports = {
  validatePagination,
  validateFilters,
  buildPaginationMetadata,
  ValidationError,
  VALID_STATUSES,
  MAX_LIMIT,
  DEFAULT_LIMIT,
  DEFAULT_PAGE
};

--------------------------------------------------------------------------------
FILE: src/controllers/ordersController.js
--------------------------------------------------------------------------------

// Orders controller with pagination and filtering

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