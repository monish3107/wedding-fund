import { adminRoute, ok, readJson } from "@/lib/api";
import { noteSchema } from "@/lib/validation";
import { updateNote } from "@/services/donations";

export const dynamic = "force-dynamic";

export const PATCH = adminRoute<{ id: string }>({}, async ({ req, params, admin }) => {
  const { note } = noteSchema.parse(await readJson(req));
  return ok(await updateNote(params.id, note, admin), "Note saved");
});
