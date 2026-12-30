import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import type { StudentRepository } from "../src/modules/students/student.repository.js";
import type { StudentRecord } from "../src/modules/students/student.schema.js";
import { redactMetadata } from "../src/utilities/logger.js";

function createInMemoryRepository(initial: StudentRecord[] = []): StudentRepository {
  const store = new Map<string, StudentRecord>(initial.map((s) => [s._id, { ...s }]));
  let seq = 1;

  return {
    async findAll() {
      return Array.from(store.values());
    },
    async findById(id) {
      return store.get(id) ?? null;
    },
    async create(input) {
      const id = String(seq++).padStart(24, "0");
      const record: StudentRecord = {
        _id: id,
        ...input,
        createdAt: new Date().toISOString()
      };
      store.set(id, record);
      return record;
    },
    async updateById(id, input) {
      const existing = store.get(id);
      if (!existing) return null;
      const updated = { ...existing, ...input };
      store.set(id, updated);
      return updated;
    },
    async deleteById(id) {
      return store.delete(id);
    }
  };
}

const VALID_ID = "507f1f77bcf86cd799439011";

describe("Modular backend API (isolated in-memory repository)", () => {
  it("responds with service metadata on / and healthy on /api/health", async () => {
    const app = createApp({
      studentRepository: createInMemoryRepository(),
      enableRateLimit: false
    });

    const root = await request(app).get("/");
    expect(root.status).toBe(200);
    expect(root.body.service).toBe("scholia-academic-os-api");
    expect(root.body.version).toBe("1.0.0");
    expect(root.body).not.toHaveProperty("phase");

    const health = await request(app).get("/api/health");
    expect(health.status).toBe(200);
    expect(health.body).toEqual({ status: "healthy" });
  });

  it("supports create, list, detail, update, and delete while stripping unknown fields", async () => {
    const app = createApp({
      studentRepository: createInMemoryRepository(),
      enableRateLimit: false
    });

    const created = await request(app)
      .post("/api/students")
      .send({
        name: "Ananya Rao",
        rollNo: "STD-101",
        className: "Grade 10 - A",
        email: "ananya.example@school.local",
        role: "admin" // Must be stripped to prevent mass assignment
      });

    expect(created.status).toBe(201);
    expect(created.body.name).toBe("Ananya Rao");
    expect(created.body).not.toHaveProperty("role");

    const id = created.body._id as string;

    const list = await request(app).get("/api/students");
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);

    const detail = await request(app).get(`/api/students/${id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.rollNo).toBe("STD-101");

    const updated = await request(app)
      .put(`/api/students/${id}`)
      .send({ className: "Grade 10 - B" });
    expect(updated.status).toBe(200);
    expect(updated.body.className).toBe("Grade 10 - B");

    const deleted = await request(app).delete(`/api/students/${id}`);
    expect(deleted.status).toBe(200);
    expect(deleted.body.message).toBe("Student deleted successfully");

    const afterDelete = await request(app).get(`/api/students/${id}`);
    expect(afterDelete.status).toBe(404);
    expect(afterDelete.body.error.code).toBe("STUDENT_NOT_FOUND");
  });

  it("rejects malformed ObjectIds with 400 and invalid payloads with structured errors", async () => {
    const app = createApp({
      studentRepository: createInMemoryRepository(),
      enableRateLimit: false
    });

    const badId = await request(app).get("/api/students/not-an-object-id");
    expect(badId.status).toBe(400);
    expect(badId.body.error.code).toBe("INVALID_ID");

    const missing = await request(app).get(`/api/students/${VALID_ID}`);
    expect(missing.status).toBe(404);

    const badBody = await request(app).post("/api/students").send({ name: "" });
    expect(badBody.status).toBe(400);
    expect(badBody.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("redacts sensitive metadata keys before logging", () => {
    const redacted = redactMetadata({
      method: "POST",
      mongodb_uri: "mongodb+srv://should-never-appear",
      password: "secret",
      email: "person@example.local",
      nested: { token: "abc", status: "ok" }
    });

    expect(redacted.method).toBe("POST");
    expect(redacted.mongodb_uri).toBe("[REDACTED]");
    expect(redacted.password).toBe("[REDACTED]");
    expect(redacted.email).toBe("[REDACTED]");
    expect((redacted.nested as Record<string, unknown>).token).toBe("[REDACTED]");
    expect((redacted.nested as Record<string, unknown>).status).toBe("ok");
  });
});
