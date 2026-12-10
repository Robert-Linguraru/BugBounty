import { z } from 'zod';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const triageSchema = z
  .object({
    status: z.enum(['PENDING', 'TRIAGED', 'RESOLVED', 'REJECTED']).optional(),
    severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
    bountyAmount: z.coerce
      .number({ invalid_type_error: 'Bounty amount must be a number' })
      .min(0, 'Bounty amount cannot be negative')
      .max(99999999.99, 'Bounty amount exceeds maximum limit')
      .optional(),
    bounty: z.coerce
      .number({ invalid_type_error: 'Bounty must be a number' })
      .min(0, 'Bounty cannot be negative')
      .max(99999999.99, 'Bounty exceeds maximum limit')
      .optional(),
    isDisclosed: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.status !== undefined ||
      data.severity !== undefined ||
      data.bountyAmount !== undefined ||
      data.bounty !== undefined ||
      data.isDisclosed !== undefined,
    {
      message:
        'At least one triage field (status, severity, bountyAmount, or isDisclosed) must be provided',
    }
  );

export async function getAllReportsAdmin(req, res) {
  try {
    const reports = await prisma.report.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            email: true,
          },
        },
      },
    });

    return res.status(200).json({
      success: true,
      data: { reports },
    });
  } catch (err) {
    console.error('Admin get reports error:', err);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch system reports',
    });
  }
}

export async function triageReport(req, res) {
  try {
    const { id } = req.params;

    const parsed = triageSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: parsed.error.issues[0]?.message || 'Invalid triage data',
      });
    }

    const existingReport = await prisma.report.findUnique({
      where: { id },
    });

    if (!existingReport) {
      return res.status(404).json({
        success: false,
        error: 'Report not found',
      });
    }

    const { status, severity, bountyAmount, bounty, isDisclosed } = parsed.data;
    const resolvedBounty = bountyAmount !== undefined ? bountyAmount : bounty;

    const updateData = {};
    if (status !== undefined) updateData.status = status;
    if (severity !== undefined) updateData.severity = severity;
    if (resolvedBounty !== undefined) updateData.bountyAmount = resolvedBounty;
    if (isDisclosed !== undefined) updateData.isDisclosed = isDisclosed;

    const updatedReport = await prisma.report.update({
      where: { id },
      data: updateData,
      include: {
        user: {
          select: {
            id: true,
            username: true,
            email: true,
          },
        },
      },
    });

    return res.status(200).json({
      success: true,
      data: { report: updatedReport },
    });
  } catch (err) {
    console.error('Triage report error:', err);
    return res.status(500).json({
      success: false,
      error: 'Failed to triage report',
    });
  }
}