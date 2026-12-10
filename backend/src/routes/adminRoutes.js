import express from 'express';
import { verifyToken, requireRole } from '../middleware/authMiddleware.js';
import {
  getAllReportsAdmin,
  triageReport,
} from '../controllers/adminController.js';

const router = express.Router();

router.use(verifyToken, requireRole('ADMIN'));

router.get('/verify', (req, res) => {
  res.status(200).json({
    message: 'Admin access granted',
    user: req.user,
  });
});

router.get('/reports', getAllReportsAdmin);
router.patch('/reports/:id/triage', triageReport);

export default router;