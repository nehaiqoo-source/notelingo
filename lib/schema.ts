import { z } from 'zod';

const nullableString = z.string().nullable();
const nullableInt = z.number().int().nullable();

export const confidenceSchema = z.enum(['high', 'medium', 'low']);
export const regionIdSchema = z.enum(['us', 'india', 'brazil', 'germany']);
export const consultLanguageSchema = z.enum(['en-US', 'hi-IN', 'es-ES', 'pt-BR', 'de-DE']);
export const patientLanguageSchema = z.enum(['en', 'hi', 'es', 'pt', 'de']);
export const turnRoleSchema = z.enum(['doctor', 'patient', 'unknown']);

export const consultResultSchema = z.object({
  patient: z.object({
    name: nullableString,
    age: nullableString,
    sex: nullableString,
  }),
  chiefComplaint: z.string(),
  note: z.object({
    format: z.string(),
    sections: z.array(z.object({ heading: z.string(), body: z.string() })),
  }),
  vitals: z.array(z.object({ label: z.string(), value: z.string(), unit: z.string() })),
  medications: z.array(
    z.object({
      genericName: z.string(),
      dose: z.string(),
      route: z.string(),
      frequency: z.string(),
      duration: z.string(),
      quantity: nullableString,
      refills: nullableInt,
      instructions: z.string(),
    }),
  ),
  codes: z.object({
    system: z.string(),
    items: z.array(
      z.object({
        code: z.string(),
        description: z.string(),
        confidence: confidenceSchema,
      }),
    ),
    billingHints: z.array(z.string()),
  }),
  doctorRegNo: nullableString,
  patientHandout: z.object({
    language: z.string(),
    summary: z.string(),
    medicationInstructions: z.array(z.string()),
    warningSigns: z.array(z.string()),
    followUp: z.string(),
  }),
  redFlags: z.array(z.string()),
  followUp: z.string(),
  disclaimer: z.string(),
});

export const notesRequestSchema = z.object({
  turns: z
    .array(
      z.object({
        role: turnRoleSchema,
        text: z.string().trim().min(1),
      }),
    )
    .min(1),
  regionId: regionIdSchema,
  consultLanguage: consultLanguageSchema,
  patientLanguage: patientLanguageSchema,
});

// ---- Strict JSON schema for Fireworks structured outputs ----

type JsonSchema = Record<string, unknown>;

const str = (): JsonSchema => ({ type: 'string' });
const nullableStr = (): JsonSchema => ({ anyOf: [{ type: 'string' }, { type: 'null' }] });
const nullableIntegerSchema = (): JsonSchema => ({ anyOf: [{ type: 'integer' }, { type: 'null' }] });
const arr = (items: JsonSchema): JsonSchema => ({ type: 'array', items });
const obj = (properties: Record<string, JsonSchema>): JsonSchema => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

export const consultResultJsonSchema: JsonSchema = obj({
  patient: obj({
    name: nullableStr(),
    age: nullableStr(),
    sex: nullableStr(),
  }),
  chiefComplaint: str(),
  note: obj({
    format: str(),
    sections: arr(obj({ heading: str(), body: str() })),
  }),
  vitals: arr(obj({ label: str(), value: str(), unit: str() })),
  medications: arr(
    obj({
      genericName: str(),
      dose: str(),
      route: str(),
      frequency: str(),
      duration: str(),
      quantity: nullableStr(),
      refills: nullableIntegerSchema(),
      instructions: str(),
    }),
  ),
  codes: obj({
    system: str(),
    items: arr(
      obj({
        code: str(),
        description: str(),
        confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
      }),
    ),
    billingHints: arr(str()),
  }),
  doctorRegNo: nullableStr(),
  patientHandout: obj({
    language: str(),
    summary: str(),
    medicationInstructions: arr(str()),
    warningSigns: arr(str()),
    followUp: str(),
  }),
  redFlags: arr(str()),
  followUp: str(),
  disclaimer: str(),
});
