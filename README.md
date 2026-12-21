# Unseen Class — MERN Study Material Website

A flexible Maharashtra SSC study-material website with:
- Public student side — NO LOGIN required
- Secure admin login
- Admin dashboard for subjects, chapters, notes/resources, and YouTube links
- PDF upload/download
- JWT authentication
- MongoDB for content metadata
- Express + Node.js API
- React + Vite frontend

## 1. Requirements
- Node.js 18+
- MongoDB Atlas or local MongoDB

## 2. Backend setup

```bash
cd server
npm install
copy .env.example .env
```

Edit `.env`:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=make_a_long_random_secret
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=change-this-password
CLIENT_URL=http://localhost:5173
CLOUDINARY_URL=your_existing_cloudinary_connection_string
```

Then:

```bash
npm run dev
```

The API runs on http://localhost:5000

## 3. Frontend setup

Open another terminal:

```bash
cd client
npm install
copy .env.example .env
npm run dev
```

Open http://localhost:5173

## 4. Admin

Go to:

http://localhost:5173/admin/login

Use the ADMIN_EMAIL and ADMIN_PASSWORD from the server `.env`.

## 5. Notes upload

Admin dashboard lets you:
- create subjects
- create chapters
- upload PDF resources
- add/edit/delete resources
- add YouTube links
- publish/unpublish resources

The deployed version uploads PDFs to Cloudinary and stores their URLs in MongoDB. Keep the existing Cloudinary credentials and upload/delete routes when deploying the practice features. The `/uploads` static route remains available for older local-file references.

## 6. Production notes

- Use HTTPS.
- Use a strong random JWT_SECRET.
- Do not commit `.env`.
- Change the default admin credentials.
- Keep the existing `CLOUDINARY_URL`, MongoDB URI and production CORS configuration unchanged.
- Put frontend and backend behind your production domain/reverse proxy.

## 7. Phase 1 — Practice Hub

New public routes (no student login):
- `/practice`: Science 1 and Science 2; 100 original revision MCQs across 20 chapters, selectable quiz lengths, instant feedback, results and answer review.
- `/daily-challenge`: five questions from both subjects; the set changes at midnight Indian Standard Time. The current 100-question starter bank cycles through 20 days.
- `/search`: find subjects, chapters, and published resources; filter results by resource type.
- Existing chapter and subject-wise PYQ pages also have local resource filters. Search results can link directly to a resource card.

### Data protection

Before MCQ Manager initialization (see section 8), the original Phase 1 practice bank requires no database migration and uses the standalone questions in `client/src/practice/questions.js`. Quiz/challenge history stays in the student's browser using `localStorage` (key: `unseenclass-practice-history-v1`); it is not sent to the server and is not synced between devices.

The additive `GET /api/public/search?q=...&type=...` route queries existing subjects, chapters and **published** resources only. Search does not increment download counts. Opening a PDF still uses the original download endpoint and its existing counter behaviour. Deploy frontend and backend together to make global search available.

Questions are newly worded practice items based on the supplied UnseenClass Science 1 MCQ compilation, Science 2 MCQ compilation, and Science 2 PYQ analysis reference. They are not labelled as exact past-paper questions. Add more questions by extending the chapter rows in `client/src/practice/questions.js`; keep question IDs stable by appending new items rather than reordering existing rows. Other subjects remain available as existing study material while their practice banks are prepared.

### Verification (run from project root)

```powershell
node --test client/tests/practice.test.mjs server/tests/search.test.mjs
cd client
node node_modules/vite/bin/vite.js build
cd ..
node client/tests/ui-smoke.mjs
```

The UI smoke test uses an isolated headless Chrome profile and local mock API, not the configured MongoDB or any production endpoint. Set `CHROME_PATH` if Chrome is installed elsewhere. Screenshots are generated in a temporary folder printed at the end of the test.

## 8. MCQ Manager (managed question bank)

Open **Admin → Manage MCQs → Initialize MCQ Manager** once. This copies the existing 100 starter questions to a new logical MongoDB database. Before initialization, the practice page uses the original local starter bank. The initializer is idempotent: repeating it does not overwrite edited questions or create duplicates.

### Separate database configuration

No migrations or modifications to the existing Subject, Chapter or Resource collections are required. By default, the server selects a different logical database, `unseenclass_mcq`, on the same MongoDB cluster using the existing connection pool. It contains only:
- `mcq_chapters` — independent practice subject/chapter catalogue
- `mcq_questions` — questions, options, correct answer, explanation and publish state
- `mcq_settings` — initialization state

Optional server environment settings:

```env
MCQ_DB_NAME=unseenclass_mcq
# Optional: separate MongoDB connection credentials for the MCQ database.
# MCQ_MONGO_URI=mongodb+srv://your-mcq-database-credentials
```

The database user needs permission to read/write the MCQ database and create its indexes. If the existing MongoDB user only has permissions for the main study-material database, grant it scoped access to the separate MCQ database or configure `MCQ_MONGO_URI` using separately scoped credentials. The server refuses to select the primary database or MongoDB system databases for MCQs. Do not change `MONGO_URI`. Restart the server after editing environment variables. If MCQ access fails, the existing notes/PYQ APIs remain unaffected.

### Add questions without redeployment

1. Choose a practice subject and chapter. To support another subject, use **Add a practice subject or chapter**.
2. Click **Add question** for manual entry, or **Bulk upload**.
3. Download the CSV template, open it in Excel, and enter up to 500 questions (including 30 or more per chapter). Upload the saved CSV or XLSX.
4. Preview validation results. Correct invalid rows before importing. Duplicate question text within that chapter is skipped; existing records are never overwritten by imports.
5. Select **Publish immediately** if ready for students, or import as drafts and review before using **Publish chapter drafts**.

Required import headers: `Question, Option A, Option B, Option C, Option D, Correct, Explanation`. Explanation may be blank (and its column is optional). Correct accepts A–D or 1–4. XLSX uses the first worksheet; formulas must be converted to values before import. Older .xls files should be saved as .xlsx. File limit: 5 MB, 500 question rows per upload.

Once initialized, the student Practice and Daily Challenge pages read published questions from the MCQ database, fetching only the selected quiz batch (up to 50) or five daily questions. Catalogue/daily reads are briefly cached; admin updates invalidate the local cache. Daily selection can change if the published bank changes during the day. Completed daily reviews are stored with their question snapshots in the browser.

### Isolated verification

```powershell
node --test client/tests/practice.test.mjs client/tests/mcq-import.test.mjs server/tests/search.test.mjs server/tests/mcq.test.mjs
node client/tests/ui-smoke.mjs
```

Tests use an in-memory MCQ store and temporary Chrome profile. They do not open or modify the configured MongoDB database. The browser test checks CSV and XLSX imports, editing, drafting, publishing, and student practice. Deploy the updated server and frontend together.

## 9. Phase 2 — Exam Prep

Students can use all three pages without signing in. Each page loads only the selected subject's data. This release requires only a frontend build and deployment. The server, environment variables, MongoDB collections and MCQ Manager are unchanged.

- **PYQ Analyser** (`/pyq-analyser`) counts the distinct papers that mention a topic. The paper index shows short descriptions, question numbers and board marks when available. A question covering several topics appears once per paper in the index. Revision picks use past frequency and do not predict the next exam.
- **Question Bank** (`/question-bank`) has 157 original practice questions across 27 chapters. Filter by subject, chapter, year of a related paper, practice marks, question type or text. Practice wording and marks are independent of the original papers. Use the existing PYQ PDFs for the original wording and diagrams.
- **Mock Tests** (`/mock-tests`) offers 20 or 40 marks across all chapters and 5 or 10 marks within one chapter. Allow two minutes per mark. MCQs score automatically. Students compare written responses with the models and assign their own marks. Skips score zero. A tab keeps one attempt per subject in `sessionStorage`, including the original deadline. Reloading or returning after expiry opens the review. Closing the tab can clear the attempt.

### Coverage and maintenance

| Subject | Source coverage | Distinct paper references |
| --- | --- | ---: |
| Science 1 | UnseenClass topic summary for July 2019 and March 2022–2026. Selected numbered references from the first four papers. March 2025 and 2026 have topic coverage only. | 75 |
| Science 2 | UnseenClass Science 2 analysis for March 2019, 2020, 2022–2024, July 2025 and March 2026. | 194 |
| Geometry | UnseenClass Geometry PYQ and theorems report for March 2019, 2020 and 2022–2026. | 192 |

Edit the reviewed subject files in `client/src/exams/data/` and rebuild the frontend to publish changes. Keep chapter order and question IDs stable. Each item has a topic, related years, practice type and marks, prompt and solution. MCQs have four options and a zero-based answer index. Each optional `refs` entry contains the paper year, question number, board marks and a short description, in that order. Add a new subject to `SUBJECTS` in `engine.js` and the lazy imports in `ExamPrep.jsx`. Update coverage assertions when the reviewed counts change.

Run these checks from the project root with Chrome available for the browser test.

```powershell
node --test client/tests/exams.test.mjs client/tests/practice.test.mjs client/tests/mcq-import.test.mjs server/tests/search.test.mjs server/tests/mcq.test.mjs
npm --prefix client run build
node client/tests/ui-smoke.mjs
```

## 10. Practice Papers

Open **Admin → Practice Papers**, choose a subject from **Subjects** and enter the paper title. Attach the question paper by uploading a PDF or pasting a public HTTPS PDF link. The answer key has its own source. Choose **Add later** to publish a paper without solutions. Clear **Visible to students** to save a draft. Select **Edit** to publish a draft, add or replace solutions, or move a paper to another subject.

Students use **Practice Papers** in the menu, on the home page or inside a subject. Choose a subject, then **Paper** or **Answers** and **Show** or **Download**. The preview includes **Open in new tab** for devices without embedded PDF support.

- The catalog reads the existing subject IDs. A removed subject's papers become hidden. An admin can reassign them or delete them.
- Uploads use the existing Cloudinary account and a dedicated `unseen-class/practice-papers` folder. Each upload has a 25 MB limit. Enable public PDF delivery on that account. Deleting a paper removes its managed uploads. External links stay at the original host.
- Direct HTTPS links must return an accessible PDF of up to 25 MB without signing in. The API checks the PDF header on save and streams the file on request. For Google Drive, paste a file sharing link and allow anyone with the link to view and download. Drive provides the preview and download and controls file permissions. Drafts are hidden on the site, but do not revoke access to an external sharing link.
- Paper metadata lives in `practice_papers` in the separate practice database configured in section 8. The application needs permission to create that collection. MCQ Manager initialization is optional. Existing subject, chapter, resource and MCQ data require no migration.

This feature requires the API and client updates. Install the dependencies from their lockfiles. Run `node --test server/tests/papers.test.mjs` and `node client/tests/ui-smoke.mjs` from the project root for isolated verification with sample PDFs and in-memory storage.
