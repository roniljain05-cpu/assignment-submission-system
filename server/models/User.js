import pool from '../config/db.js';

export async function createUser({ name, email, password, role }) {
  const result = await pool.query(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, password, role, created_at AS "createdAt"`,
    [name, email.toLowerCase(), password, role]
  );
  return result.rows[0];
}

export async function findUserByEmail(email) {
  const result = await pool.query(
    `SELECT id, name, email, password, role, created_at AS "createdAt"
     FROM users WHERE email = $1`,
    [email.toLowerCase()]
  );
  return result.rows[0] || null;
}

export async function findUserById(id) {
  const result = await pool.query(
    `SELECT id, name, email, role, created_at AS "createdAt"
     FROM users WHERE id = $1`,
    [id]
  );
  return result.rows[0] || null;
}
