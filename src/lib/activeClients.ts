import { ClientCategory } from "@/models/MasterData";
import { ACTIVE_FILTER } from "./status";

/**
 * Mongo filter for clients usable in forms/templates: the client itself is enabled
 * and its category is not disabled. Legacy docs without isActive count as enabled.
 */
export async function activeClientFilter(): Promise<Record<string, unknown>> {
  const disabledCats = await ClientCategory.find({ isActive: false }, "name").lean<{ name: string }[]>();
  const filter: Record<string, unknown> = { ...ACTIVE_FILTER };
  if (disabledCats.length) filter.category = { $nin: disabledCats.map((c) => c.name) };
  return filter;
}
