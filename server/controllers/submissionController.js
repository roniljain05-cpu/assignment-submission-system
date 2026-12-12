import { Readable } from 'node:stream';
import { findAssignment } from '../models/Assignment.js';
import {
  createSubmission,
  findSubmission,
  listSubmissions,
  updateSubmission,
  deleteSubmission
} from '../models/Submission.js';
import { storeFile } from '../services/upload.js';

const validStatuses = ['Pending', 'Under Review', 'Evaluated', 'Rejected'];

export async function create(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Assignment file is required' });
    }

    const assignment = await findAssignment(req.body.assignmentId);

    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    if (new Date(assignment.deadline) < new Date()) {
      return res.status(400).json({ message: 'The assignment deadline has passed' });
    }

    const fileUrl = await storeFile(req.file);

    const submission = await createSubmission({
      assignmentId: assignment._id,
      studentId: req.user.id,
      fileUrl,
      originalFileName: req.file.originalname,
      description: req.body.description || ''
    });

    res.status(201).json({ message: 'Submission created', submission });
  } catch (error) {
    next(error);
  }
}

export async function list(req, res, next) {
  try {
    if (req.query.status && !validStatuses.includes(req.query.status)) {
      return res.status(400).json({ message: 'Invalid submission status' });
    }

    const submissions = await listSubmissions({
      role: req.user.role,
      userId: req.user.id,
      assignmentId: req.query.assignmentId,
      status: req.query.status
    });

    res.json({ submissions });
  } catch (error) {
    next(error);
  }
}

export async function detail(req, res, next) {
  try {
    const submission = await findSubmission(req.params.id);

    if (!submission) {
      return res.status(404).json({ message: 'Submission not found' });
    }

    if (req.user.role === 'student' &&
        String(submission.studentId.id) !== req.user.id) {
      return res.status(403).json({
        message: 'You can only access your own submissions'
      });
    }

    if (req.user.role === 'faculty' &&
        String(submission.assignmentId.facultyId) !== req.user.id) {
      return res.status(403).json({
        message: 'You can only access submissions for your assignments'
      });
    }

    res.json({ submission });
  } catch (error) {
    next(error);
  }
}

export async function evaluate(req, res, next) {
  try {
    const submission = await findSubmission(req.params.id);

    if (!submission) {
      return res.status(404).json({ message: 'Submission not found' });
    }

    if (String(submission.assignmentId.facultyId) !== req.user.id) {
      return res.status(403).json({
        message: 'You can only evaluate submissions for your assignments'
      });
    }

    const { status, marks, feedback } = req.body;

    if (status !== undefined && !validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid evaluation status' });
    }

    if (
      marks !== undefined &&
      marks !== null &&
      marks !== '' &&
      (!Number.isFinite(Number(marks)) || Number(marks) < 0 || Number(marks) > 100)
    ) {
      return res.status(400).json({ message: 'Marks must be between 0 and 100' });
    }

    const updated = await updateSubmission(req.params.id, {
      status: status ?? submission.status,
      marks: marks === undefined
        ? submission.marks
        : (marks === null || marks === '' ? null : Number(marks)),
      feedback: feedback === undefined ? submission.feedback : String(feedback),
      evaluatedBy: req.user.id
    });

    res.json({ message: 'Evaluation updated', submission: updated });
  } catch (error) {
    next(error);
  }
}

export async function update(req, res, next) {
  return evaluate(req, res, next);
}

export async function setStatus(req, res, next) {
  return evaluate(req, res, next);
}

export async function remove(req, res, next) {
  try {
    const submission = await findSubmission(req.params.id);

    if (!submission) {
      return res.status(404).json({ message: 'Submission not found' });
    }

    if (req.user.role === 'student' &&
        String(submission.studentId.id) !== req.user.id) {
      return res.status(403).json({
        message: 'You can only delete your own submissions'
      });
    }

    if (req.user.role === 'faculty' &&
        String(submission.assignmentId.facultyId) !== req.user.id) {
      return res.status(403).json({
        message: 'You can only delete submissions for your assignments'
      });
    }

    if (req.user.role === 'student' && submission.status !== 'Pending') {
      return res.status(409).json({
        message: 'Only pending submissions can be deleted'
      });
    }

    await deleteSubmission(req.params.id);
    res.json({ message: 'Submission deleted' });
  } catch (error) {
    next(error);
  }
}

export async function download(req, res, next) {
  try {
    const submission = await findSubmission(req.params.id);

    if (!submission) {
      return res.status(404).json({ message: 'Submission not found' });
    }

    if (
      req.user.role === 'student' &&
      String(submission.studentId.id) !== req.user.id
    ) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    if (
      req.user.role === 'faculty' &&
      String(submission.assignmentId.facultyId) !== req.user.id
    ) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    const file = await fetch(submission.fileUrl);

    if (!file.ok || !file.body) {
      throw Object.assign(
        new Error('Stored file could not be retrieved'),
        { status: 502 }
      );
    }

    res.setHeader(
      'Content-Type',
      file.headers.get('content-type') || 'application/octet-stream'
    );

    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(submission.originalFileName)}`
    );

    Readable.fromWeb(file.body).pipe(res);
  } catch (error) {
    next(error);
  }
}
