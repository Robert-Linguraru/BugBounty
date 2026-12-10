import { Router } from 'express';
import {
  createReport,
  getReports,
  getReportById,
  updateReport,
  deleteReport,
  createComment
} from '../controllers/reportController.js';
import {
  authorizeReportAttachment,
  createAttachment,
  parseAttachmentUpload
} from '../controllers/attachmentController.js';
import { verifyToken } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/', verifyToken, createReport);
router.get('/', verifyToken, getReports);
router.get('/:id', verifyToken, getReportById);
router.put('/:id', verifyToken, updateReport);
router.delete('/:id', verifyToken, deleteReport);
router.post('/:id/comments', verifyToken, createComment);
router.post(
  '/:id/attachments',
  verifyToken,
  authorizeReportAttachment,
  parseAttachmentUpload,
  createAttachment
);

export default router;