# CampusDesk · Assignment Submission System

CampusDesk is a role based coursework portal for students and faculty. Students browse assignments, upload work, and see evaluation results. Faculty publish assignments, review student submissions, and record marks and feedback.

## Features

- JWT sign in and registration, bcrypt password hashes, and faculty registration protected by an invite code.
- Student and faculty dashboards, assignment search, assignment details, deadline display, and role based navigation.
- Secure, authenticated PDF, DOCX, and ZIP submission uploads (up to 10 MB) to Cloudinary. No production upload relies on ephemeral server disk.
- Student ownership and faculty assignment ownership enforced on submission access and evaluation.
- Submission status filters; evaluation status, marks, and feedback.
- Health endpoint at `/api/health`, request logging, rate limits on authentication, Helmet headers, validation, and centralized errors.
- Responsive React interface with loading, empty, success, and error states.

## Technology and architecture

React 18, Vite, React Router, Axios, Express, Mongoose, MongoDB, JWT, bcryptjs, Multer, and Cloudinary.

```mermaid
flowchart LR
  Browser[React + Vite] -->|JSON / multipart, Bearer JWT| API[Express REST API]
  API --> Auth[JWT and role middleware]
  API --> DB[(MongoDB Atlas / Mongoose)]
  API --> Files[Cloudinary raw file storage]
```

## Project layout

```text
client/src/       React app, routes, pages, shared components, API and styles
server/config/    MongoDB connection
server/controllers/ Auth, assignment and submission handlers
server/middleware/ Authentication, authorization, validation, logging, errors
server/models/    User, Assignment and Submission schemas
server/routes/    REST route definitions
server/services/  Cloudinary upload handling
server/tests/     API integration tests backed by mongodb-memory-server
```

## Data models

- **User:** name, normalized unique email, bcrypt password hash (excluded from normal queries), role (`student` or `faculty`), createdAt.
- **Assignment:** title, description, subject, deadline, facultyId reference, createdAt.
- **Submission:** assignmentId and studentId references, cloud file URL and original name, description, status, marks, feedback, evaluatedBy, submittedAt, evaluatedAt. One submission per student per assignment is enforced by a unique index.

## API

All routes are prefixed by `/api`. Protected routes use `Authorization: Bearer <token>`.

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | Register student; faculty requires `FACULTY_INVITE_CODE` |
| POST | `/auth/login` | Public | Sign in and receive JWT |
| GET | `/auth/profile` | Signed in | Current account |
| GET | `/health` | Public | Service health check |
| GET | `/assignments` | Signed in | List assignments |
| GET | `/assignments/:id` | Signed in | Assignment detail |
| POST | `/assignments` | Faculty | Create assignment |
| PUT / DELETE | `/assignments/:id` | Owning faculty | Edit/delete assignment (delete only before submissions) |
| POST | `/submissions` | Student | Multipart submission (`file`, `assignmentId`, optional `description`) |
| GET | `/submissions` | Signed in | Own submissions (student) or submissions for own assignments (faculty); optional `assignmentId`, `status` filters |
| GET | `/submissions/:id` | Owner student / assignment faculty | Submission detail |
| GET | `/submissions/:id/download` | Owner student / assignment faculty | Authenticated file download streamed by the API |
| PUT | `/submissions/:id` | Owning faculty | Update status, marks, feedback |
| PATCH | `/submissions/:id/status` | Owning faculty | Update evaluation status |
| DELETE | `/submissions/:id` | Owner student / assignment faculty | Delete; students can delete pending work |

Evaluation statuses are `Pending`, `Under Review`, `Evaluated`, and `Rejected`. Marks are limited to 0–100.

## Run locally

Requirements: Node.js 20 or later and MongoDB (local MongoDB or Atlas).

1. Copy `server/.env.example` to `server/.env` and set a MongoDB URI and a random JWT secret of at least 32 characters. Set Cloudinary credentials for upload support and choose a private faculty invite code.
2. Copy `client/.env.example` to `client/.env` if the API is not at its default `http://localhost:4000/api`.
3. Install and start:

   ```sh
   npm install
   npm run dev
   ```

   Vite serves the client on port 5173 and the API on port 4000. Register a student through the UI. Faculty self-registration requires the configured invite code.

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `MONGODB_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | Random secret, minimum 32 characters |
| `CLIENT_URL` | Production | Allowed frontend origin(s), comma separated |
| `PORT` | Render provides | API listen port (local default 4000) |
| `NODE_ENV` | No | Set to `production` in deployment |
| `JWT_EXPIRES_IN` | No | Token lifetime (default `7d`) |
| `FACULTY_INVITE_CODE` | Yes for faculty accounts | Private faculty registration code |
| `CLOUDINARY_CLOUD_NAME` | Yes for uploads | Cloudinary account name |
| `CLOUDINARY_API_KEY` | Yes for uploads | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Yes for uploads | Cloudinary API secret |
| `VITE_API_URL` | Production frontend | Full API base URL, e.g. `https://your-api.onrender.com/api` |

Never commit `.env` files or expose server secrets in `VITE_*` variables.

## Tests and production build

```sh
npm install
npm test
npm run build
```

API tests cover registration and login, faculty assignment creation, student submission retrieval, unauthenticated and wrong-role requests, evaluation, invalid file types, and invalid credentials. The test environment uses an isolated in-memory MongoDB and a test-only storage URL; production requires Cloudinary credentials.

## Deployment preparation (Render + MongoDB Atlas)

`render.yaml` defines the backend web service and static frontend. It contains no credential values. Render prompts for variables marked `sync: false`; the JWT secret and faculty invite code are generated in Render. The services share this monorepo, so configure the Render Blueprint root as the repository root.

Before creating the Blueprint:

1. Create an Atlas cluster and database user. Use Atlas's generated `mongodb+srv://` application connection string for `MONGODB_URI`, with `/campusdesk` as the database path, for example `mongodb+srv://<db-user>:<url-encoded-password>@<cluster-host>/campusdesk?retryWrites=true&w=majority`. Enter the actual URI directly in Render; do not put the password in Git or chat. Add the Render service's outbound IP ranges to the Atlas IP access list, or configure private networking. Avoid an unrestricted IP entry where possible.
2. In Render's Blueprint setup, provide `MONGODB_URI`, `CLIENT_URL`, the three Cloudinary values, and `VITE_API_URL` when prompted. `CLIENT_URL` must be the final frontend origin, and `VITE_API_URL` must be the backend URL ending in `/api`. If the service URLs are not known during Blueprint creation, add these two values in the dashboard after the services are created; changing `VITE_API_URL` requires a frontend rebuild.
3. In Render, open the `campusdesk-api` service, select **Environment**, then **Environment Variables** → **Edit** → **Add variable**. Set key `MONGODB_URI` to the Atlas URI above and save/deploy the service. Render supplies `PORT`. The backend binds to `0.0.0.0`. `/api/health` returns `200` with `database: connected` only when Mongoose is connected, and production startup rejects a URI that targets a database other than `campusdesk`.
4. Check both services after deployment, then verify registration, assignment creation, Cloudinary upload/download, and evaluation using the public sites. Record only the verified public URLs here.

The current checkout has not been deployed. Keep the local `server/.env` out of Git; put production values only in Render's environment-variable settings.
