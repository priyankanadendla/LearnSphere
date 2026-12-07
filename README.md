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

## Notes
This is a runnable local demonstration/MVP. It is not production-ready: it has no real user authentication, role-based access control, email/SMS integration, or production database. Do not use it for real personal or citizen data. Back up `data.json` before resetting or moving the project.
