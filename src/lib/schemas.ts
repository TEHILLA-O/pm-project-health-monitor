import { z } from "zod";

export const noQuery = z.object({}).strict();

export const taskQuery = z
  .object({
    filter: z.enum(["all", "overdue", "blocked", "open"]).optional(),
  })
  .strict();

export const runBody = z
  .object({
    useAi: z.boolean().optional(),
    createDraft: z.boolean().optional(),
    channel: z.enum(["slack", "email", "notion"]).optional(),
  })
  .strict();

export const draftBody = z
  .object({
    channel: z.enum(["slack", "email", "notion"]).optional(),
  })
  .strict();

export const assistantBody = z
  .object({
    question: z.string().trim().min(2).max(500),
  })
  .strict();

export const loginBody = z
  .object({
    password: z.string().min(1).max(200),
    next: z.string().max(200).optional(),
  })
  .strict();

export const mcpBody = z
  .object({
    jsonrpc: z.literal("2.0"),
    id: z.union([z.string().max(80), z.number(), z.null()]).optional(),
    method: z.string().trim().min(1).max(80),
    params: z.unknown().optional(),
  })
  .strict();
