# Student Management System (MERN Stack)

Full working CRUD app: Add / View / Edit / Delete / Search students.

## What you need installed first (one-time, on your computer)
1. **Node.js** — download from https://nodejs.org (LTS version)
2. **MongoDB Community Server** — download from https://www.mongodb.com/try/download/community
   - After installing, make sure MongoDB is running in the background (it usually runs automatically as a service on Windows).

## How to run (every time)

### Step 1 — Start the backend
Open a terminal/command prompt:
```
cd student-management-system/backend
npm install
npm start
```
You should see: `MongoDB connected successfully` and `Server running on http://localhost:5000`

Leave this terminal open.

### Step 2 — Start the frontend
Open a **second** terminal/command prompt:
```
cd student-management-system/frontend
npm install
npm run dev
```
It will show a link like `http://localhost:5173` — open that in your browser.

### Step 3 — Use the app
- Click **+ Add Student** to add records
- View, Edit, Delete, and Search all work out of the box
- Data is saved in MongoDB, so it stays even after you close the app

## If something goes wrong
- **"MongoDB connection error"** → MongoDB isn't running. Open "Services" (Windows) and start the "MongoDB" service, or reinstall MongoDB Community Server.
- **Blank page / network error on frontend** → make sure the backend terminal is still running and shows no errors.
- **Port already in use** → close other running Node apps, or change PORT in `backend/server.js`.

## Deployment (making it publicly usable online)

The app deploys as: **MongoDB Atlas** (cloud database) → **backend on Vercel** → **frontend on Vercel**. No code changes are needed beyond what's already in this repo — you just configure environment variables in each Vercel project.

### Step 1 — Create a MongoDB Atlas database
1. Sign up / log in at https://www.mongodb.com/cloud/atlas
2. Create a free cluster.
3. Under **Database Access**, create a database user (username + password).
4. Under **Network Access**, allow access from anywhere (`0.0.0.0/0`) so Vercel can connect.
5. Click **Connect → Drivers**, copy the connection string. It looks like:
   ```
   mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/studentDB?retryWrites=true&w=majority
   ```
   Make sure the database name in the string is `studentDB`, and put in your real username/password.

### Step 2 — Deploy the backend to Vercel
1. Push this repo to GitHub (make sure `node_modules` and `.env` are not committed — `.gitignore` already excludes them).
2. On https://vercel.com, click **Add New → Project**, import the repo, and set the **Root Directory** to `backend`.
3. In the project's **Environment Variables**, add:
   - `MONGODB_URI` = your Atlas connection string from Step 1
   - `FRONTEND_URL` = your frontend's Vercel URL (you can add/update this after Step 3, once you know it)
4. Deploy. Once done, copy the backend's URL, e.g. `https://your-backend.vercel.app`.
5. Visit `https://your-backend.vercel.app/api/students` in your browser — you should see `[]` (an empty array) if everything connected correctly.

### Step 3 — Deploy the frontend to Vercel
1. On Vercel, click **Add New → Project** again, import the same repo, and set the **Root Directory** to `frontend`.
2. In the project's **Environment Variables**, add:
   - `VITE_API_URL` = `https://your-backend.vercel.app/api/students` (the backend URL from Step 2, with `/api/students` appended)
3. Deploy. Vercel will build with `npm run build` automatically.
4. Once deployed, go back to the **backend** project's environment variables and set `FRONTEND_URL` to this frontend's URL (e.g. `https://your-frontend.vercel.app`), then redeploy the backend so CORS allows it.

### Step 4 — Verify
- Open the frontend URL — the Dashboard, Students list, Add/Edit/Delete/Search, and dark/light mode should all work exactly as they do locally.
- Refresh the page while on `/students`, `/add`, or `/edit/:id` — it should still load correctly (not a 404), thanks to `frontend/vercel.json`.

### Notes
- Local development is unaffected: if `MONGODB_URI` / `VITE_API_URL` are not set, the app falls back to `mongodb://127.0.0.1:27017/studentDB` and `http://localhost:5000/api/students`, exactly like before.
- Never commit real credentials. Use `backend/.env.example` and `frontend/.env.example` as templates for your own local `.env` files (which are gitignored).

## For your report screenshots
1. Screenshot of Add Student form
2. Screenshot of Student List table
3. Screenshot of Postman testing a GET/POST request to `http://localhost:5000/api/students`
4. Screenshot of MongoDB Compass (optional) showing the `studentDB` database with saved records

## UI notes
- The app has a light/dark mode toggle (moon/sun icon, top right). Your choice is remembered between visits.
- No new setup steps — same `npm install` / `npm run dev` as before. If the app was already running, stop it (Ctrl+C in that terminal) and run `npm run dev` again to load the new design.

## Tech used (matches your training)
- Frontend: React.js, React Router, custom CSS design system
- Backend: Node.js, Express.js
- Database: MongoDB (via Mongoose)

## What's new: Dashboard + Dark Mode
- **Dashboard home page** — shows total students, class count, and recently added students
- **Dark / light mode toggle** — the 🌙/☀️ button in the top-right of the navbar. Your preference is remembered next time you open the app.
- Custom professional styling (no more plain Bootstrap look) — cards, clean typography (Poppins + Inter), consistent color system across both themes.

If your frontend was already running, just refresh the browser tab after re-downloading — no need to redo the setup steps.
