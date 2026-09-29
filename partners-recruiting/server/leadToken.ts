import { z } from "zod";

export const leadTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{20,64}$/);
