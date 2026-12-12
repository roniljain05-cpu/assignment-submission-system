import pool from '../config/db.js';

const submissionSelect = `
  SELECT
    s.id AS "_id",
    s.assignment_id AS "assignment_id",
    s.student_id AS "student_id",
    s.file_url AS "fileUrl",
    s.original_file_name AS "originalFileName",
    s.description,
    s.status,
    s.marks,
    s.feedback,
    s.evaluated_by AS "evaluated_by",
    s.submitted_at AS "submittedAt",
    s.evaluated_at AS "evaluatedAt",
    jsonb_build_object(
      'id', a.id,
      'title', a.title,
      'subject', a.subject,
      'deadline', a.deadline,
      'facultyId', a.faculty_id
    ) AS "assignmentId",
    jsonb_build_object(
      'id', student.id,
      'name', student.name,
      'email', student.email
    ) AS "studentId",
    CASE WHEN evaluator.id IS NULL THEN NULL
      ELSE jsonb_build_object('id', evaluator.id, 'name', evaluator.name)
    END AS "evaluatedBy"
  FROM submissions s
  JOIN assignments a ON a.id = s.assignment_id
  JOIN users student ON student.id = s.student_id
  LEFT JOIN users evaluator ON evaluator.id = s.evaluated_by
`;

export async function createSubmission(data) {
  const result = await pool.query(`
    INSERT INTO submissions
      (assignment_id, student_id, file_url, original_file_name, description)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING id
  `, [
    data.assignmentId,
    data.studentId,
    data.fileUrl,
    data.originalFileName,
    data.description || ''
  ]);

  return findSubmission(result.rows[0].id);
}

export async function findSubmission(id) {
  const result = await pool.query(
    `${submissionSelect} WHERE s.id = $1`,
    [id]
  );
  return result.rows[0] || null;
}

export async function listSubmissions({ role, userId, assignmentId, status }) {
  const conditions = [];
  const values = [];

  if (role === 'student') {
    values.push(userId);
    conditions.push(`s.student_id = $${values.length}`);
  } else {
    values.push(userId);
    conditions.push(`a.faculty_id = $${values.length}`);
  }

  if (assignmentId) {
    values.push(assignmentId);
    conditions.push(`s.assignment_id = $${values.length}`);
  }

  if (status) {
    values.push(status);
    conditions.push(`s.status = $${values.length}`);
  }

  const result = await pool.query(
    `${submissionSelect}
     WHERE ${conditions.join(' AND ')}
     ORDER BY s.submitted_at DESC`,
    values
  );

  return result.rows;
}

export async function updateSubmission(id, data) {
  const result = await pool.query(`
    UPDATE submissions
    SET status = $2,
        marks = $3,
        feedback = $4,
        evaluated_by = $5,
        evaluated_at = NOW()
    WHERE id = $1
    RETURNING id
  `, [
    id,
    data.status,
    data.marks,
    data.feedback,
    data.evaluatedBy
  ]);

  if (!result.rowCount) return null;
  return findSubmission(id);
}

export async function deleteSubmission(id) {
  const result = await pool.query(
    'DELETE FROM submissions WHERE id = $1 RETURNING id',
    [id]
  );
  return result.rowCount > 0;
}
