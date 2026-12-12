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

Run JavaScript syntax validation and the complete built-in Node.js test suite:

```powershell
npm test
```

For watch mode while developing:

```powershell
npm run test:watch
```

The test command first checks JavaScript syntax under `server.js`, `lib/`, and `public/`, then runs the built-in Node `node:test` suite. It does not require third-party test packages. GitHub Actions runs the same command for pushes to the project branch and pull requests targeting `main`.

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
- Server-side course, learner, and assessment validation
- Bounded JSON request bodies, explicit API error codes, safe static-file allowlisting, and configurable origin policy
- Atomic revisioned storage, checksums, recovery backups, and legacy JSON migration
- Tamper-evident audit ledger with hash-linked events, integrity verification, filters, and bounded queries
- Data-quality profiling for required fields, duplicates, orphan course references, collection completeness, and status distribution
- Learner data portability, previewable erasure plans, keyed pseudonymization, and legal-hold-aware retention planning
- Responsive browser interface with CSV import preview, duplicate-handling choices, and CSV export
- CSV import API with field mapping, referential checks, row-level error reporting, dry-run planning, and atomic apply

## JSON storage engine

The `lib/json-store.js` module is used by the HTTP server for the application's local JSON data. It can also be used by other services:

```js
const { JsonStore } = require('./lib/json-store');

const store = new JsonStore('./data.json', {
  initialData: { courses: [], students: [], assessments: [] },
  validate: data => Array.isArray(data.courses) &&
    Array.isArray(data.students) && Array.isArray(data.assessments)
});

await store.read();
const snapshot = await store.snapshot();
await store.update(data => {
  data.courses.push({ id: 'course-1', title: 'Example course' });
}, { expectedRevision: snapshot.revision });

const integrity = await store.verify();
```

Each successful write increments a revision and stores a SHA-256 checksum. Replacement is written to a unique temporary file and renamed into place; the previous primary file is retained as a backup. If the primary file is damaged, `recover()` can restore the last valid backup. Plain JSON objects from earlier versions are read as revision zero and upgraded to the versioned envelope on their next write.

Revision checks protect callers from stale updates, and a per-instance queue serializes concurrent operations made through the same store instance. This is not a distributed lock: separate processes or separate store instances writing the same path concurrently are not coordinated.

## HTTP API behavior

The server preserves the existing routes:
- `GET /api/health` — health status
- `GET /api/data` — all stored collections
- `GET /api/courses`, `/api/students`, `/api/assessments` — list records
- `POST` to a collection — validate and create a record
- `PUT /api/{collection}/{id}` — validate and update a record
- `DELETE /api/{collection}/{id}` — remove a record
- `GET /api/export/{collection}` — download the collection as CSV
- `GET /api/data-quality` — profile stored records and report quality issues
- `GET /api/learner-export/{id}` — export the selected learner's linked records
- `POST /api/import/{collection}` — preview a CSV import; add `?dryRun=false` to apply it

Writes use the JSON storage engine, so validation errors do not partially update the stored collection. JSON bodies are limited to 1 MiB by default. The server only serves the known frontend assets; it does not map arbitrary URL paths to files. Set `allowedOrigin` when creating the server to enable a specific CORS origin. CORS is not open by default.

## Weighted gradebook engine

The `lib/gradebook-engine.js` module calculates learner grades from weighted categories and assignment results. It supports missing-work policies (`zero`, `exclude`, and `incomplete`), excused assignments, dropped-lowest rules, extra credit, late penalties, grade overrides with mandatory reasons, configurable grade bands, and class-level summaries.

```js
const { calculateGradebook } = require('./lib/gradebook-engine');

const result = calculateGradebook({
  categories: [
    { id: 'coursework', name: 'Coursework', weight: 40 },
    { id: 'exam', name: 'Final exam', weight: 60 }
  ],
  assignments: [
    { id: 'project', categoryId: 'coursework', pointsPossible: 100 },
    { id: 'final', categoryId: 'exam', pointsPossible: 100 }
  ],
  missingPolicy: 'zero'
}, [
  { learnerId: 'learner-1', assignmentId: 'project', pointsEarned: 85 },
  { learnerId: 'learner-1', assignmentId: 'final', pointsEarned: 92 }
]);

console.log(result.learners[0].finalPercentage);
console.log(result.gradeDistribution);
```

Categories must have unique IDs and weights totaling 100. When a category has no graded work for a learner, the remaining active category weights are normalized for that learner. The engine is a calculation library; it does not publish grades or change the application's current assessment data model.

## Assessment item analysis

The `lib/item-analysis.js` module evaluates question performance from actual learner attempt responses. It reports item difficulty, upper/lower group discrimination, point-biserial correlation, distractor selection, unanswered counts, score variance, and Cronbach's alpha. It does not generate sample attempts or fill missing answers with fabricated responses.

```js
const { analyzeAssessment } = require('./lib/item-analysis');

const report = analyzeAssessment(
  [{ id: 'q1', options: ['A', 'B', 'C'], correctOption: 1 }],
  [
    { learnerId: 'learner-1', responses: { q1: 1 } },
    { learnerId: 'learner-2', responses: { q1: 0 } }
  ]
);

console.log(report.itemAnalysis[0].difficultyIndex);
console.log(report.itemAnalysis[0].distractors);
```

Reliability statistics are returned as null when the sample cannot support a meaningful calculation. Difficulty and discrimination are descriptive diagnostics, not automatic decisions to remove questions.

## Data quality report

The `lib/data-quality.js` module checks the three demo collections for missing or invalid fields, duplicate IDs, duplicate natural keys, and learner or assessment references to missing courses. It reports collection-level field completeness, status distributions, valid and invalid record counts, an overall quality score, and corrective recommendations. The dashboard displays a concise quality summary, and `GET /api/data-quality` returns the full report. The report only describes records already stored; it does not silently change or delete data. `compareDataQualityReports(previous, current)` compares snapshots and highlights score changes, completeness regressions, and collection-level improvements.

## Learner privacy operations

The `lib/learner-data-privacy.js` module provides data portability and lifecycle primitives over caller-supplied collections:

- `exportLearnerData` collects the learner record and records linked through configured learner, student, or user reference fields.
- `planLearnerErasure` creates a read-only plan; `applyLearnerErasure` applies it only if the source data has not changed since the plan was created.
- `pseudonymizeLearnerData` replaces direct identifiers and configured personal fields while preserving linked-record consistency. It requires a caller-managed secret salt; the output is pseudonymized, not guaranteed anonymous.
- `createRetentionPlan` identifies expired records, honors record-level and ID-based legal holds, and supports delete or field-redaction actions. `applyRetentionPlan` rejects stale plans.

The HTTP API exposes learner export at `GET /api/learner-export/{id}`. Erasure, pseudonymization, and retention are library operations only; they are not automatically run against application data. These primitives do not establish legal compliance or replace a documented retention schedule, identity verification, authorization, audit logging, and tested backups.

## Audit ledger

The `lib/audit-ledger.js` module provides an append-only in-memory ledger. Each event includes its sequence, workspace, actor, action, entity, timestamp, metadata, previous hash, and SHA-256 event hash.

```js
const { createAuditLedger } = require('./lib/audit-ledger');

const ledger = createAuditLedger();
ledger.append({
  workspaceId: 'workspace-1',
  actorId: 'instructor-1',
  action: 'COURSE_CREATED',
  entityType: 'course',
  entityId: 'course-1',
  metadata: { source: 'admin-panel' }
});

console.log(ledger.verify());
console.log(ledger.query({ workspaceId: 'workspace-1', limit: 25 }));
```

The ledger verifies sequence continuity and hash links, supports atomic batch appends, filtered queries, bounded result sizes, and aggregate summaries. It is an in-memory primitive in this release; it is not yet connected to the HTTP routes or persisted automatically. Hash chaining makes accidental or unauthorized edits detectable when the history is verified, but it does not replace authenticated access controls or external immutable backups.

## Course outcome analytics

The `lib/course-outcomes.js` module produces a deterministic course-level report from the platform's course, student, and assessment records, plus supplied assessment results. It includes learner and active-learner counts, overdue and upcoming assessment counts, submitted-result coverage, average score percentage, and pass rate. The reference date and pass threshold are configurable; score metrics remain null when no results exist rather than treating missing results as zero.

```js
const { summarizeCourseOutcomes } = require('./lib/course-outcomes');

const report = summarizeCourseOutcomes({
  courses: data.courses,
  students: data.students,
  assessments: data.assessments,
  results: assessmentResults,
  asOf: new Date(),
  passPercentage: 40
});

console.log(report.totals);
console.log(report.courses);
```

Pass `results` from a trusted assessment-results source using `assessmentId`, `studentId`, and `marksObtained`. The module validates references, enrollment-to-assessment course matching, score bounds, and duplicate submissions. It does not fabricate results or infer marks for learners who have not submitted.

## Notes

This remains a local demonstration/MVP. It has no real user authentication, no production database, and no configured email/SMS integration. The HTTP server can enforce the reusable role policy on course, learner, assessment, import, and export API routes when an authentication provider is injected. For example, create it with `createServer({ requireAuthentication: true, authenticate: async request => sessionProvider.getPrincipal(request) })`; the callback must return a trusted identity containing `id`, `workspaceId`, and `roles`, or return null. Without this option, the local demo remains unauthenticated. The current data model does not yet apply per-record workspace filtering, so this is route-level role enforcement rather than complete multi-tenant isolation. Do not use it for real personal or citizen data without implementing authentication, authorization enforcement, operational backups, and deployment security.


## Repository quality report

Run `npm run quality` to calculate a transparent repository-local score out of 10. The report counts non-blank application JavaScript lines in `server.js`, `lib/`, and `public/` as production LOC. Build and quality tooling under `scripts/` is excluded; test LOC is reported separately. CSV, JSON, and documentation are excluded from production LOC. The rubric checks syntax, test pairing, documentation, CI, HTTP security safeguards, and the 5,000-production-LOC threshold. It is an internal engineering score, not a rating issued by CodeFactor, SonarCloud, or another external rating service. The command fails when the score is below 6/10 or production LOC is below 5,000.

## Legacy CSV snapshot

`legacy.csv` is a normalized migration snapshot of the repository's existing `data.json` records when this file was added. Each row represents one existing field keyed by entity type and record ID. No additional learner records or synthetic assessment results are generated. Refresh the snapshot from the source data when it changes.
