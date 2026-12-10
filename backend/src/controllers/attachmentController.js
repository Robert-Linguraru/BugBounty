import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const uploadDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../uploads/attachments'
);
const allowedTypes = new Map([
  ['.png', 'image/png'],
  ['.pdf', 'application/pdf']
]);

class UploadValidationError extends Error {}

function getSafeOriginalName(originalName) {
  if (typeof originalName !== 'string') {
    throw new UploadValidationError('A valid filename is required');
  }

  const fileName = originalName
    .replace(/\\/g, '/')
    .split('/')
    .pop()
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim();

  if (!fileName) {
    throw new UploadValidationError('A valid filename is required');
  }

  return fileName;
}

function getValidatedExtension(file) {
  const originalName = getSafeOriginalName(file.originalname);
  const extension = path.extname(originalName).toLowerCase();
  const expectedMimeType = allowedTypes.get(extension);

  if (!expectedMimeType || file.mimetype !== expectedMimeType) {
    throw new UploadValidationError('Only .png and .pdf files are allowed');
  }

  return { originalName, extension };
}

const multerUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1
  },
  fileFilter(req, file, callback) {
    try {
      getValidatedExtension(file);
      callback(null, true);
    } catch (error) {
      callback(error);
    }
  }
}).single('file');

export async function authorizeReportAttachment(req, res, next) {
  try {
    const report = await prisma.report.findUnique({
      where: { id: req.params.id },
      select: { id: true, userId: true }
    });

    if (!report) {
      return res.status(404).json({
        success: false,
        error: 'Report not found'
      });
    }

    if (report.userId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: You do not have access to this report'
      });
    }

    req.report = report;
    return next();
  } catch (error) {
    console.error('Authorize report attachment error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to verify report access'
    });
  }
}

export function parseAttachmentUpload(req, res, next) {
  multerUpload(req, res, (error) => {
    if (!error) {
      return next();
    }

    if (error instanceof multer.MulterError) {
      const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      const message =
        error.code === 'LIMIT_FILE_SIZE'
          ? 'File exceeds the 5 MB upload limit'
          : error.code === 'LIMIT_UNEXPECTED_FILE'
            ? 'Upload exactly one file using the "file" field'
            : 'Invalid file upload';

      return res.status(status).json({ success: false, error: message });
    }

    if (error instanceof UploadValidationError) {
      return res.status(400).json({ success: false, error: error.message });
    }

    return next(error);
  });
}

function hasValidSignature(buffer, extension) {
  if (extension === '.png') {
    return buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    );
  }

  return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

export async function createAttachment(req, res) {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      error: 'A file is required in the "file" field'
    });
  }

  let originalName;
  let extension;
  try {
    ({ originalName, extension } = getValidatedExtension(req.file));
  } catch (error) {
    return res.status(400).json({ success: false, error: error.message });
  }

  if (!hasValidSignature(req.file.buffer, extension)) {
    return res.status(400).json({
      success: false,
      error: 'File contents do not match the declared file type'
    });
  }

  const storedName = `${randomUUID()}${extension}`;
  const filePath = path.join(uploadDirectory, storedName);
  let fileWritten = false;

  try {
    await mkdir(uploadDirectory, { recursive: true });
    await writeFile(filePath, req.file.buffer, { flag: 'wx' });
    fileWritten = true;

    const attachment = await prisma.attachment.create({
      data: {
        reportId: req.report.id,
        originalName,
        storedName,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size
      }
    });

    return res.status(201).json({
      success: true,
      data: { attachment }
    });
  } catch (error) {
    if (fileWritten) {
      try {
        await unlink(filePath);
      } catch (cleanupError) {
        if (cleanupError.code !== 'ENOENT') {
          console.error('Failed to remove unrecorded attachment:', cleanupError);
        }
      }
    }

    console.error('Create attachment error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to save attachment'
    });
  }
}
