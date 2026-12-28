import mongoose, { Schema } from "mongoose";
import type { StudentRecord } from "./student.schema.js";

const studentSchema = new Schema<Omit<StudentRecord, "_id">>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    rollNo: { type: String, required: true, trim: true, maxlength: 40 },
    className: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, trim: true, maxlength: 160 },
    phone: { type: String, trim: true, maxlength: 30 },
    address: { type: String, trim: true, maxlength: 300 },
    dob: { type: String, trim: true },
    createdAt: { type: Date, default: Date.now }
  },
  {
    versionKey: false
  }
);

studentSchema.index({ createdAt: -1 });
studentSchema.index({ rollNo: 1 });

export const StudentModel =
  mongoose.models.Student || mongoose.model<Omit<StudentRecord, "_id">>("Student", studentSchema);
