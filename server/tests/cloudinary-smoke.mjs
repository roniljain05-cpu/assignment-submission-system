import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import pool from '../config/db.js';

const api = 'http://127.0.0.1:4000/api';
const marker = `cloudinary-smoke-${randomUUID()}`;
const mail = suffix => `${marker}-${suffix}@example.invalid`;
const accounts = [];

let assignmentId;
let submissionId;
let fileUrl;

const result = {
  cloudinaryUpload: false,
  databaseUrlMatches: false,
  facultyDownload: false,
  unauthorizedDenied: false,
  cloudinaryAssetRemoved: false,
  testRecordsRemoved: false
};

async function call(path, { token, ...options } = {}) {
  const headers = new Headers(options.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(`${api}${path}`, { ...options, headers });
}

async function json(response) {
  const data = await response.json();
  if (!response.ok) {
    throw new Error(`API ${response.status}: ${data.message || 'request failed'}`);
  }
  return data;
}

try {
  if (
    !process.env.CLOUDINARY_CLOUD_NAME ||
    !process.env.CLOUDINARY_API_KEY ||
    !process.env.CLOUDINARY_API_SECRET
  ) {
    throw new Error('Cloudinary configuration is incomplete');
  }

  const facultyData = await json(await call('/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Smoke Faculty',
      email: mail('faculty'),
      password: 'Smoke-test-password-123',
      role: 'faculty',
      inviteCode: process.env.FACULTY_INVITE_CODE
    })
  }));
  accounts.push(facultyData.user.id);

  const studentData = await json(await call('/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Smoke Student',
      email: mail('student'),
      password: 'Smoke-test-password-123'
    })
  }));
  accounts.push(studentData.user.id);

  const outsiderData = await json(await call('/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Smoke Outsider',
      email: mail('outsider'),
      password: 'Smoke-test-password-123'
    })
  }));
  accounts.push(outsiderData.user.id);

  const assignment = await json(await call('/assignments', {
    token: facultyData.token,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Cloudinary smoke test',
      description: 'Temporary upload verification.',
      subject: 'System check',
      deadline: new Date(Date.now() + 60 * 60 * 1000).toISOString()
    })
  }));

  assignmentId = assignment.assignment.id || assignment.assignment._id;

  const form = new FormData();
  form.set('assignmentId', assignmentId);
  form.set('description', 'Temporary Cloudinary integration verification.');
  form.set(
    'file',
    new Blob(
      [Buffer.from('%PDF-1.4\n% CampusDesk Cloudinary smoke test\n%%EOF\n')],
      { type: 'application/pdf' }
    ),
    'campusdesk-cloudinary-smoke.pdf'
  );

  const uploaded = await json(await call('/submissions', {
    token: studentData.token,
    method: 'POST',
    body: form
  }));

  submissionId = uploaded.submission.id || uploaded.submission._id;
  fileUrl = uploaded.submission.fileUrl || uploaded.submission.file_url;

  result.cloudinaryUpload = new URL(fileUrl).hostname === 'res.cloudinary.com';
  if (!result.cloudinaryUpload) {
    throw new Error('Upload response did not contain a Cloudinary secure URL');
  }

  const saved = await pool.query(
    'SELECT file_url FROM submissions WHERE id = $1',
    [submissionId]
  );

  result.databaseUrlMatches =
    saved.rows.length > 0 && saved.rows[0].file_url === fileUrl;

  if (!result.databaseUrlMatches) {
    throw new Error('PostgreSQL file_url does not match the Cloudinary upload URL');
  }

  const downloaded = await call(
    `/submissions/${submissionId}/download`,
    { token: facultyData.token }
  );

  const bytes = Buffer.from(await downloaded.arrayBuffer());
  result.facultyDownload =
    downloaded.status === 200 &&
    bytes.toString('utf8').startsWith('%PDF-1.4');

  if (!result.facultyDownload) {
    throw new Error(`Authorized faculty download failed (HTTP ${downloaded.status})`);
  }

  const denied = await call(
    `/submissions/${submissionId}/download`,
    { token: outsiderData.token }
  );

  result.unauthorizedDenied = denied.status === 403;

  if (!result.unauthorizedDenied) {
    throw new Error(`Unauthorized download was not rejected (HTTP ${denied.status})`);
  }
} catch (error) {
  result.failure = error?.message || 'Smoke test failed';
} finally {
  if (fileUrl) {
    try {
      const path = new URL(fileUrl).pathname;
      const publicId = decodeURIComponent(
        path.split('/upload/')[1] || ''
      ).replace(/^v\d+\//, '');

      cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET
      });

      const deleted = await cloudinary.uploader.destroy(publicId, {
        resource_type: 'raw',
        type: 'upload',
        invalidate: true
      });

      result.cloudinaryAssetRemoved =
        deleted.result === 'ok' || deleted.result === 'not found';
    } catch {
      result.cloudinaryAssetRemoved = false;
    }
  }

  try {
    if (submissionId) {
      await pool.query('DELETE FROM submissions WHERE id = $1', [submissionId]);
    }

    if (assignmentId) {
      await pool.query('DELETE FROM assignments WHERE id = $1', [assignmentId]);
    }

    if (accounts.length) {
      await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [accounts]);
    }

    result.testRecordsRemoved = true;
  } catch (error) {
    result.cleanupFailure = error.message;
    result.testRecordsRemoved = false;
  }

  await pool.end();
}

console.log(JSON.stringify(result, null, 2));

if (
  !result.cloudinaryUpload ||
  !result.databaseUrlMatches ||
  !result.facultyDownload ||
  !result.unauthorizedDenied ||
  !result.testRecordsRemoved ||
  (fileUrl && !result.cloudinaryAssetRemoved)
) {
  process.exitCode = 1;
}
