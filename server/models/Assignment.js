import pool from '../config/db.js';

const assignmentSelect = `
  SELECT
    a.id AS "_id",
    a.title,
    a.description,
    a.subject,
    a.deadline,
    a.faculty_id AS "faculty_id",
    a.created_at AS "createdAt",
    jsonb_build_object('id', u.id, 'name', u.name) AS "facultyId"
  FROM assignments a
  JOIN users u ON u.id = a.faculty_id
`;

export async function listAssignments() {
  const result = await pool.query(`
    ${assignmentSelect}
    ORDER BY a.deadline ASC
  `);
  return result.rows;
}

export async function findAssignment(id) {
  const result = await pool.query(
    `${assignmentSelect} WHERE a.id = $1`,
    [id]
  );
  return result.rows[0] || null;
}

export async function createAssignment(data) {
  const result = await pool.query(`
    INSERT INTO assignments (title, description, subject, deadline, faculty_id)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING id
  `, [
    data.title,
    data.description,
    data.subject,
    data.deadline,
    data.facultyId
  ]);

  return findAssignment(result.rows[0].id);
}

export async function updateAssignment(id, data) {
  const result = await pool.query(`
    UPDATE assignments
    SET title = $2, description = $3, subject = $4, deadline = $5
    WHERE id = $1
    RETURNING id
  `, [
    id,
    data.title,
    data.description,
    data.subject,
    data.deadline
  ]);

  return result.rowCount ? findAssignment(id) : null;
}

export async function deleteAssignment(id) {
  const result = await pool.query(
    'DELETE FROM assignments WHERE id = $1 RETURNING id',
    [id]
  );
  return result.rowCount > 0;
}

export async function hasSubmissions(id) {
  const result = await pool.query(
    'SELECT 1 FROM submissions WHERE assignment_id = $1 LIMIT 1',
    [id]
  );
  return result.rowCount > 0;
}
