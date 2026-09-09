import axios from "axios";

// In production, set VITE_API_URL (e.g. https://your-backend.vercel.app/api/students)
// as a Vercel environment variable for the frontend project.
// Locally, it falls back to the same localhost URL as before.
const baseURL = import.meta.env.VITE_API_URL || "http://localhost:5000/api/students";

const API = axios.create({
  baseURL
});

export const getStudents = () => API.get("/");
export const getStudent = (id) => API.get(`/${id}`);
export const addStudent = (data) => API.post("/", data);
export const updateStudent = (id, data) => API.put(`/${id}`, data);
export const deleteStudent = (id) => API.delete(`/${id}`);
