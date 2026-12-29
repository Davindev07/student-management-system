import type { CreateStudentInput, StudentRecord, UpdateStudentInput } from "./student.schema.js";
import { StudentModel } from "./student.model.js";

export interface StudentRepository {
  findAll(): Promise<StudentRecord[]>;
  findById(id: string): Promise<StudentRecord | null>;
  create(input: CreateStudentInput): Promise<StudentRecord>;
  updateById(id: string, input: UpdateStudentInput): Promise<StudentRecord | null>;
  deleteById(id: string): Promise<boolean>;
}

type RawStudentDoc = Omit<StudentRecord, "_id"> & { _id: unknown };

function toStudentRecord(doc: RawStudentDoc): StudentRecord {
  return {
    _id: String(doc._id),
    name: doc.name,
    rollNo: doc.rollNo,
    className: doc.className,
    email: doc.email,
    phone: doc.phone,
    address: doc.address,
    dob: doc.dob,
    createdAt: doc.createdAt
  };
}

/**
 * Mongoose-backed implementation (used only against isolated local MongoDB
 * during development; never connected to production Atlas in Phase 1).
 */
export const mongooseStudentRepository: StudentRepository = {
  async findAll() {
    const docs = await StudentModel.find().sort({ createdAt: -1 }).limit(500).lean<RawStudentDoc[]>();
    return docs.map(toStudentRecord);
  },

  async findById(id: string) {
    const doc = await StudentModel.findById(id).lean<RawStudentDoc | null>();
    return doc ? toStudentRecord(doc) : null;
  },

  async create(input: CreateStudentInput) {
    const created = await StudentModel.create(input);
    return toStudentRecord(created.toObject() as RawStudentDoc);
  },

  async updateById(id: string, input: UpdateStudentInput) {
    const updated = await StudentModel.findByIdAndUpdate(
      id,
      { $set: input },
      { returnDocument: "after", runValidators: true }
    ).lean<RawStudentDoc | null>();
    return updated ? toStudentRecord(updated) : null;
  },

  async deleteById(id: string) {
    const deleted = await StudentModel.findByIdAndDelete(id).lean<RawStudentDoc | null>();
    return Boolean(deleted);
  }
};
