import {
  listAssignments,
  findAssignment,
  createAssignment,
  updateAssignment,
  deleteAssignment,
  hasSubmissions
} from '../models/Assignment.js';

export async function list(req, res, next) {
  try {
    res.json({ assignments: await listAssignments() });
  } catch (error) {
    next(error);
  }
}

export async function detail(req, res, next) {
  try {
    const assignment = await findAssignment(req.params.id);
    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }
    res.json({ assignment });
  } catch (error) {
    next(error);
  }
}

export async function create(req, res, next) {
  try {
    const deadline = new Date(req.body.deadline);

    if (!Number.isFinite(deadline.getTime()) || deadline <= new Date()) {
      return res.status(400).json({ message: 'Deadline must be a valid future date' });
    }

    const assignment = await createAssignment({
      ...req.body,
      deadline,
      facultyId: req.user.id
    });

    res.status(201).json({ message: 'Assignment created', assignment });
  } catch (error) {
    next(error);
  }
}

export async function update(req, res, next) {
  try {
    const existing = await findAssignment(req.params.id);

    if (!existing) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    if (String(existing.facultyId.id) !== req.user.id) {
      return res.status(403).json({
        message: 'You can only update your own assignments'
      });
    }

    const deadline = req.body.deadline === undefined
      ? existing.deadline
      : new Date(req.body.deadline);

    if (!Number.isFinite(new Date(deadline).getTime()) || new Date(deadline) <= new Date()) {
      return res.status(400).json({ message: 'Deadline must be a valid future date' });
    }

    const assignment = await updateAssignment(req.params.id, {
      title: req.body.title ?? existing.title,
      description: req.body.description ?? existing.description,
      subject: req.body.subject ?? existing.subject,
      deadline
    });

    res.json({ message: 'Assignment updated', assignment });
  } catch (error) {
    next(error);
  }
}

export async function remove(req, res, next) {
  try {
    const existing = await findAssignment(req.params.id);

    if (!existing) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    if (String(existing.facultyId.id) !== req.user.id) {
      return res.status(403).json({
        message: 'You can only delete your own assignments'
      });
    }

    if (await hasSubmissions(req.params.id)) {
      return res.status(409).json({
        message: 'Assignments with submissions cannot be deleted'
      });
    }

    await deleteAssignment(req.params.id);
    res.json({ message: 'Assignment deleted' });
  } catch (error) {
    next(error);
  }
}
