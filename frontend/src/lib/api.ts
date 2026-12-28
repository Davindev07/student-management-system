import axios from "axios";
import { z } from "zod";
import { studentSchema, type Student, type StudentFormValues } from "../types/academic";
import {
  createMockStudent,
  deleteMockStudent,
  getMockStudent,
  listMockStudents,
  updateMockStudent
} from "./mockStore";

const baseURL = import.meta.env.VITE_API_URL || "http://localhost:5000/api/students";

const SAMPLE_MODE_KEY = "scholia-sample-mode";

const client = axios.create({
  baseURL,
  timeout: 6000
});

export function isSampleModeEnabled(): boolean {
  if (import.meta.env.VITE_USE_MOCK_API === "true") return true;
  try {
    return window.localStorage.getItem(SAMPLE_MODE_KEY) === "true";
  } catch {
    return false;
  }
}

export function setSampleModeEnabled(enabled: boolean): void {
  try {
    if (enabled) {
      window.localStorage.setItem(SAMPLE_MODE_KEY, "true");
    } else {
      window.localStorage.removeItem(SAMPLE_MODE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function getStudents(): Promise<Student[]> {
  if (isSampleModeEnabled()) {
    return listMockStudents();
  }
  const response = await client.get("/");
  return z.array(studentSchema).parse(response.data);
}

export async function getStudent(id: string): Promise<Student> {
  if (isSampleModeEnabled()) {
    const found = getMockStudent(id);
    if (!found) throw new Error("Student not found in sample data.");
    return found;
  }
  const response = await client.get(`/${encodeURIComponent(id)}`);
  return studentSchema.parse(response.data);
}

export async function addStudent(data: StudentFormValues): Promise<Student> {
  if (isSampleModeEnabled()) {
    return createMockStudent(data);
  }
  const response = await client.post("/", data);
  return studentSchema.parse(response.data);
}

export async function updateStudent(id: string, data: StudentFormValues): Promise<Student> {
  if (isSampleModeEnabled()) {
    const updated = updateMockStudent(id, data);
    if (!updated) throw new Error("Student not found in sample data.");
    return updated;
  }
  const response = await client.put(`/${encodeURIComponent(id)}`, data);
  return studentSchema.parse(response.data);
}

export async function deleteStudent(id: string): Promise<{ message: string }> {
  if (isSampleModeEnabled()) {
    const ok = deleteMockStudent(id);
    if (!ok) throw new Error("Student not found in sample data.");
    return { message: "Student deleted from sample data" };
  }
  const response = await client.delete(`/${encodeURIComponent(id)}`);
  return response.data;
}

export function getApiBaseUrl(): string {
  return baseURL;
}
