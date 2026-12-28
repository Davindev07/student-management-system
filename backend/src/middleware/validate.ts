import type { RequestHandler } from "express";
import type { ZodTypeAny } from "zod";
import { AppError } from "../utilities/errors.js";

/**
 * Validates request body against a strict Zod schema, replacing `req.body`
 * with the parsed allow-listed output to prevent mass-assignment.
 */
export function validateBody<T extends ZodTypeAny>(schema: T): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(result.error);
      return;
    }
    req.body = result.data;
    next();
  };
}

/**
 * Validates that a route parameter is a 24-hex MongoDB ObjectId before hitting
 * the repository layer, preventing CastError 500 responses.
 */
export function validateObjectIdParam(paramName = "id"): RequestHandler {
  const objectIdRegex = /^[a-f\d]{24}$/i;
  return (req, _res, next) => {
    const raw = req.params[paramName];
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (!value || !objectIdRegex.test(value)) {
      next(
        new AppError(400, "INVALID_ID", `Parameter "${paramName}" must be a valid 24-character hex ID.`)
      );
      return;
    }
    next();
  };
}
