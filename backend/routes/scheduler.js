const express = require('express');
const router = express.Router();
const schedulerController = require('../controllers/schedulerController');

router.post('/run', schedulerController.runScheduler);
router.get('/latest', schedulerController.getLatestSolution);

module.exports = router;
