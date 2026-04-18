const express = require('express');
const router = express.Router();
const {
  getAllItems,
  getItemById,
  createItem,
  updateItem,
  deleteItem
} = require('../controllers/example.controller');

// GET all items
router.get('/', getAllItems);

// GET single item by ID
router.get('/:id', getItemById);

// POST create new item
router.post('/', createItem);

// PUT update item
router.put('/:id', updateItem);

// DELETE item
router.delete('/:id', deleteItem);

module.exports = router;
