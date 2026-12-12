# LearnSphere

Learning & Assessment Management Platform

## Requirements
- Node.js 18 or newer
- npm (included with Node.js)

## Run locally
1. Extract this ZIP.
2. Open PowerShell in the extracted `LearnSphere` folder.
3. Run:

```powershell
npm install
npm start
```

No third-party npm packages are required. The application stores demo records in `data.json` in this project folder and creates it automatically on first launch.

## Run tests

Run the complete built-in Node.js test suite:

```powershell
npm test
```

For watch mode while developing:

```powershell
npm run test:watch
```

The suite uses Node's built-in `node:test` runner and does not require third-party test packages. GitHub Actions runs the same command for pushes to the project branch and pull requests targeting `main`.

## Open the application
- Frontend: http://localhost:4100
- Health check: http://localhost:4100/api/health

Stop the server with `Ctrl + C`.

## Included features
- Dashboard overview of courses, students and assessments
- Course create, edit and delete
- Student create, edit and delete
- Assessment create, edit and delete
- JSON file persistence through a local API
- Responsive browser interface
- Reusable JSON storage engine with atomic file replacement, serialized in-process updates, revision conflict detection, checksum verification, backup recovery, legacy JSON migration, configurable validation and size limits

## JSON storage engine

The `lib/json-store.js` module provides a reusable file-backed store for services that need stronger persistence guarantees than direct file writes.

```js
const { JsonStore } = require('./lib/json-store');

const store = new JsonStore('./data.json', {
  initialData: { courses: [], students: [] },
  validate: data => Array.isArray(data.courses) && Array.isArray(data.students)
});

await store.read();
const snapshot = await store.snapshot();
await store.update(data => {
  data.courses.push({ id: 'course-1', title: 'Example course' });
}, { expectedRevision: snapshot.revision });

const integrity = await store.verify();
```

Each successful write increments a revision and stores a SHA-256 checksum. Replacement is written to a unique temporary file and renamed into place; the previous primary file is retained as a backup. If the primary file is damaged, `recover()` can restore the last valid backup. Plain JSON objects from earlier versions are read as revision zero and upgraded to the versioned envelope on their next write.

Revision checks protect callers from stale updates, and a per-instance queue serializes concurrent operations made through the same store instance. This is not a distributed lock: separate processes or separate store instances writing the same path concurrently are not coordinated. The module is a storage primitive and is not yet wired into the demo HTTP server.

## Notes
This is a runnable local demonstration/MVP. It is not production-ready: it has no real user authentication, role-based access control, email/SMS integration, or production database. Do not use it for real personal or citizen data. Back up `data.json` before resetting or moving the project.
