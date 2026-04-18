const { promisePool } = require('../config/database');

// Example: Get all items
const getAllItems = async (req, res, next) => {
  try {
    const [rows] = await promisePool.query('SELECT * FROM your_table_name');
    res.status(200).json({
      success: true,
      data: rows
    });
  } catch (error) {
    next(error);
  }
};

// Example: Get single item by ID
const getItemById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const [rows] = await promisePool.query(
      'SELECT * FROM your_table_name WHERE id = ?',
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Item not found'
      });
    }

    res.status(200).json({
      success: true,
      data: rows[0]
    });
  } catch (error) {
    next(error);
  }
};

// Example: Create new item
const createItem = async (req, res, next) => {
  try {
    const { name, description } = req.body;

    const [result] = await promisePool.query(
      'INSERT INTO your_table_name (name, description) VALUES (?, ?)',
      [name, description]
    );

    res.status(201).json({
      success: true,
      message: 'Item created successfully',
      data: {
        id: result.insertId,
        name,
        description
      }
    });
  } catch (error) {
    next(error);
  }
};

// Example: Update item
const updateItem = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, description } = req.body;

    const [result] = await promisePool.query(
      'UPDATE your_table_name SET name = ?, description = ? WHERE id = ?',
      [name, description, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Item not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Item updated successfully'
    });
  } catch (error) {
    next(error);
  }
};

// Example: Delete item
const deleteItem = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [result] = await promisePool.query(
      'DELETE FROM your_table_name WHERE id = ?',
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Item not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Item deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllItems,
  getItemById,
  createItem,
  updateItem,
  deleteItem
};
