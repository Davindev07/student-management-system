# Student Management System

A full-stack **MERN (MongoDB, Express.js, React.js, Node.js)** Student Management System for managing student records with a clean, responsive interface.

## 🌐 Live Demo

**Frontend:** https://student-management-system-hmt8.vercel.app

**Backend API:** https://student-management-system-ashy-rho.vercel.app

**Students API:** https://student-management-system-ashy-rho.vercel.app/api/students

## 💻 GitHub Repository

https://github.com/Davindev07/student-management-system

---

## ✨ Features

- 📊 Dashboard with student statistics
- 👨‍🎓 Add student records
- 👁️ View student details
- ✏️ Edit student records
- 🗑️ Delete student records
- 🔍 Search students by name, roll number, or class
- 🌙 Dark / Light mode
- 💾 Persistent theme preference using local storage
- 📱 Responsive user interface
- 🔗 REST API integration
- ☁️ MongoDB Atlas cloud database
- 🚀 Frontend and backend deployed on Vercel
- 🔄 Complete CRUD functionality on the live deployment

---

## 🛠️ Tech Stack

### Frontend
- React.js
- Vite
- React Router
- Axios
- JavaScript
- Custom CSS

### Backend
- Node.js
- Express.js
- Mongoose
- CORS

### Database
- MongoDB
- MongoDB Atlas

### Deployment
- Vercel — Frontend
- Vercel — Backend

### Version Control
- Git
- GitHub

---

## 🏗️ Application Architecture

```text
                    USER / BROWSER
                         │
                         ▼
              ┌─────────────────────┐
              │   Vercel Frontend   │
              │   React + Vite      │
              └──────────┬──────────┘
                         │
                    Axios / REST API
                         │
                         ▼
              ┌─────────────────────┐
              │    Vercel Backend   │
              │ Node.js + Express   │
              │     + Mongoose      │
              └──────────┬──────────┘
                         │
                    MongoDB URI
                         │
                         ▼
              ┌─────────────────────┐
              │    MongoDB Atlas    │
              │ Student Database    │
              └─────────────────────┘
```

## 📁 Project Structure

```text
student-management-system/
│
├── backend/
│   ├── models/
│   │   └── Student.js
│   ├── routes/
│   │   └── students.js
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   ├── package-lock.json
│   ├── server.js
│   └── vercel.json
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── App.jsx
│   │   ├── api.js
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   ├── package-lock.json
│   ├── vercel.json
│   └── vite.config.js
│
└── README.md
```

---

# 🚀 Getting Started Locally

## Prerequisites

Install:

1. **Node.js** — LTS version recommended
2. **MongoDB Community Server** for local MongoDB development, or use MongoDB Atlas

## 1. Clone the Repository

```bash
git clone https://github.com/Davindev07/student-management-system.git
cd student-management-system
```

## 2. Start the Backend

```bash
cd backend
npm install
npm start
```

The backend runs on:

```text
http://localhost:5000
```

For development with Nodemon:

```bash
npm run dev
```

### Backend environment variables

Create `backend/.env` if you want to configure them explicitly. Use `backend/.env.example` as the template:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/studentDB
PORT=5000
FRONTEND_URL=http://localhost:5173
```

If `MONGODB_URI` is not provided, the app falls back to:

```text
mongodb://127.0.0.1:27017/studentDB
```

**Never commit real credentials or `.env` files.**

## 3. Start the Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Vite will provide a local URL similar to:

```text
http://localhost:5173
```

### Frontend environment variable

Use `frontend/.env.example` as the template:

```env
VITE_API_URL=http://localhost:5000/api/students
```

If it is not provided, the frontend falls back to the same local API URL.

---

# ☁️ Deployment

The deployed architecture is:

```text
MongoDB Atlas
      ↓
Vercel Backend
      ↓
Vercel Frontend
```

## Step 1 — MongoDB Atlas

1. Create/sign in to MongoDB Atlas.
2. Create a database deployment.
3. Create a database user.
4. Configure Network Access for the deployed backend.
5. Choose **Connect → Drivers → Node.js**.
6. Copy the `mongodb+srv://...` connection string.
7. Keep credentials private and store the connection string in Vercel Environment Variables.

## Step 2 — Deploy Backend to Vercel

1. Import the GitHub repository.
2. Set **Root Directory** to `backend`.
3. Use **Express** as the application preset.
4. Add these environment variables:

```text
MONGODB_URI
FRONTEND_URL
```

5. Deploy.

Backend:

https://student-management-system-ashy-rho.vercel.app

Students API:

https://student-management-system-ashy-rho.vercel.app/api/students

The API returns `[]` when the database contains no students.

## Step 3 — Deploy Frontend to Vercel

1. Create another Vercel project from the same GitHub repository.
2. Set **Root Directory** to `frontend`.
3. Use **Vite** as the application preset.
4. Add:

```text
VITE_API_URL=https://student-management-system-ashy-rho.vercel.app/api/students
```

5. Deploy.

Frontend:

https://student-management-system-hmt8.vercel.app

## Step 4 — Configure CORS

Set the backend environment variable:

```text
FRONTEND_URL=https://student-management-system-hmt8.vercel.app
```

Then redeploy the backend so the change takes effect.

The frontend also includes a Vercel SPA rewrite so routes such as `/students`, `/add`, and `/edit/:id` work correctly after refresh.

---

# 🧪 Live Verification

The deployed application has been verified for:

- ✅ Frontend loading
- ✅ Backend response
- ✅ MongoDB Atlas connection
- ✅ Create student
- ✅ Read student list
- ✅ View student details
- ✅ Update student
- ✅ Delete student
- ✅ Search
- ✅ Dark / Light mode
- ✅ Client-side navigation

Request flow:

```text
React Frontend
      ↓
Axios
      ↓
Vercel Express API
      ↓
Mongoose
      ↓
MongoDB Atlas
```

---

# 🔌 API Endpoints

Base URL:

```text
https://student-management-system-ashy-rho.vercel.app/api/students
```

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/students` | Get all students |
| GET | `/api/students/:id` | Get one student |
| POST | `/api/students` | Add a student |
| PUT | `/api/students/:id` | Update a student |
| DELETE | `/api/students/:id` | Delete a student |

---

# 👨‍🎓 Student Data Model

| Field | Type | Required |
|---|---|---|
| `name` | String | Yes |
| `rollNo` | String | Yes |
| `className` | String | Yes |
| `email` | String | No |
| `phone` | String | No |
| `address` | String | No |
| `dob` | Date | No |
| `createdAt` | Date | Automatically generated |

---

# 🔐 Environment Variables

### Backend

```env
MONGODB_URI=
PORT=5000
FRONTEND_URL=
```

### Frontend

```env
VITE_API_URL=
```

Never commit `.env` files or real database credentials. Use the `.env.example` files as templates.

---

# 🖥️ UI Features

### Dashboard
- Total student count
- Class count
- Recently added students

### Student Management
- Add
- View
- Edit
- Delete
- Search

### Theme
- Light mode
- Dark mode
- Preference saved in local storage

### Design
- Responsive layout
- Custom styling
- Clean cards and tables
- Consistent typography
- Light and dark theme support

---

# 🧪 Suggested College Report Screenshots

1. Dashboard
2. Student List
3. Add Student form
4. Edit Student form
5. Student Details
6. Live deployed application
7. MongoDB Atlas database
8. API testing / backend response

Avoid publishing real students' personal information in public screenshots.

---

# 📚 What This Project Demonstrates

- React component development
- React Router
- State and context management
- REST APIs
- Axios
- Express.js routing
- Node.js backend development
- MongoDB and Mongoose
- CRUD operations
- Environment variables
- CORS
- Git and GitHub
- Vercel deployment
- MongoDB Atlas
- Frontend/backend/cloud database integration

---

# 🔮 Future Improvements

- Authentication and authorization
- Admin/user roles
- Pagination
- Advanced filtering
- Form validation improvements
- Export student records
- Attendance management
- Student performance tracking
- Automated testing
- More detailed analytics

---

## 👨‍💻 Author

**Davin Patel**  
Computer Engineering Student

## ⭐ Project Links

**Live Demo:**  
https://student-management-system-hmt8.vercel.app

**GitHub:**  
https://github.com/Davindev07/student-management-system
