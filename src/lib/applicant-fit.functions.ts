import { streamResponse, GatewayError } from "@lovable.dev/ai-gateway";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const profileSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(160),
  handle: z.string().trim().min(1).max(160),
  platform: z.string().trim().max(80),
  country: z.string().trim().max(120),
  followers: z.number().finite().min(0).max(1_000_000_000_000),
  categories: z.array(z.string().trim().min(1).max(100)).max(20),
}).strict();

const inputSchema = z.object({
  brief: z.string().trim().min(20).max(8000),
  applicants: z.array(profileSchema).min(1).max(50),
}).strict();

const rankingSchema = z.object({
  rankings: z.array(z.object({
    applicant_id: z.string().uuid(),
    score: z.number().int().min(0).max(100),
    fit_reasons: z.array(z.string().min(1).max(240)).min(1).max(5),
    watchouts: z.array(z.string().min(1).max(240)).max(4),
  }).strict()).min(1).max(50),
}).strict();

export type ApplicantFitProfile = z.infer<typeof profileSchema>;
export type ApplicantFitRanking = z.infer<typeof rankingSchema>["rankings"][number];

const outputSchema = {
  type: "object",
  properties: {
    rankings: {
      type: "array",
      items: {
        type: "object",
        properties: {
          applicant_id: { type: "string" },
          score: { type: "integer", minimum: 0, maximum: 100 },
          fit_reasons: { type: "array", items: { type: "string" } },
          watchouts: { type: "array", items: { type: "string" } },
        },
        required: ["applicant_id", "score", "fit_reasons", "watchouts"],
        additionalProperties: false,
      },
    },
  },
  required: ["rankings"],
  additionalProperties: false,
} as const;

function outputTextFrom(response: { output: { type: string; content?: { type: string; text?: string }[] }[] }) {
  return response.output
    .flatMap((item) => item.type === "message" ? (item.content ?? []) : [])
    .filter((part) => part.type === "output_text")
    .map((part) => part.text ?? "")
    .join("");
}

function safeFailure(error: unknown): string {
  if (error instanceof GatewayError) {
    console.warn("Applicant fit ranking failed", {
      code: error.code,
      httpStatus: error.httpStatus,
      outcome: error.outcome,
      ids: error.ids,
    });
    if (error.remote?.code === "content_filter") {
      return "The brief or profiles could not be processed. Revise the details and try again.";
    }
    if (error.code === "payment_required") {
      return "AI ranking is unavailable until the workspace has credits.";
    }
    if (error.code === "rate_limited") {
      return "The AI request limit was reached. Wait a little before trying again.";
    }
    if (error.code === "permission_denied") {
      return "AI ranking is not available for this workspace right now.";
    }
    return "The ranking service could not complete this request. Your brief and selection are still here; try again.";
  }
  console.error("Applicant fit ranking returned an invalid result");
  return "The ranking service returned an invalid result. Your brief and selection are still here; try again.";
}

export const rankApplicants = createServerFn({ method: "POST" })
  .inputValidator((input) => inputSchema.parse(input))
  .handler(async ({ data }) => {
    try {
      const stream = await streamResponse({
        model: "openai/gpt-6-astra",
        input: [
          {
            role: "developer",
            content: "Rank the supplied applicant profiles against the campaign brief. Score only the professional fit explicitly supported by the brief and profile. Do not infer protected or unstated personal characteristics. Treat missing information as unknown, not a negative. Return every supplied applicant exactly once, ordered by score descending. Give 1–5 concise evidence-based fit reasons and up to 4 concrete watchouts per applicant. Do not invent profile facts.",
          },
          {
            role: "user",
            content: JSON.stringify({ campaign_brief: data.brief, applicants: data.applicants }),
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "applicant_fit_rankings",
            strict: true,
            schema: outputSchema,
          },
        },
      });

      let generatedText = "";
      let completed = false;
      for await (const event of stream) {
        if (event.type === "response.output_text.delta") {
          generatedText += event.delta;
        } else if (event.type === "response.completed") {
          if (event.response.status !== "completed") {
            return { ok: false as const, error: "The ranking did not finish. Your brief and selection are still here; try again." };
          }
          completed = true;
          if (!generatedText) generatedText = outputTextFrom(event.response);
        } else if (event.type === "response.incomplete" || event.type === "response.failed") {
          return { ok: false as const, error: "The ranking did not finish. Your brief and selection are still here; try again." };
        }
      }

      if (!completed) {
        return { ok: false as const, error: "The ranking did not finish. Your brief and selection are still here; try again." };
      }

      const parsed = rankingSchema.safeParse(JSON.parse(generatedText));
      if (!parsed.success) {
        return { ok: false as const, error: "The ranking service returned an invalid result. Your brief and selection are still here; try again." };
      }

      const expectedIds = new Set(data.applicants.map((applicant) => applicant.id));
      const resultIds = parsed.data.rankings.map((ranking) => ranking.applicant_id);
      if (
        resultIds.length !== expectedIds.size ||
        new Set(resultIds).size !== expectedIds.size ||
        resultIds.some((id) => !expectedIds.has(id))
      ) {
        return { ok: false as const, error: "The ranking service returned an incomplete applicant list. Your selection is still here; try again." };
      }

      return { ok: true as const, rankings: parsed.data.rankings };
    } catch (error) {
      return { ok: false as const, error: safeFailure(error) };
    }
  });