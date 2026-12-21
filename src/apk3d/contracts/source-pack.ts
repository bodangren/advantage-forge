/**
 * The launch pack: the skin a launch context and a model-pack manifest name. The ids copy the
 * source pack folders (src/pack.ts), which contracts cannot import; a test guards the copy.
 */
import { z } from 'zod';

export const LAUNCH_PACK_IDS = ['chibi-quest', 'riven-lands'] as const;

export const launchPackSchema = z.enum(LAUNCH_PACK_IDS);

export type LaunchPack = z.infer<typeof launchPackSchema>;

export const DEFAULT_LAUNCH_PACK: LaunchPack = 'chibi-quest';

/** The launch pack of typed options. It refuses nothing: a host reads a raw value with `readLaunchPack`. */
export function launchPackOf(options: { pack?: LaunchPack | undefined } | undefined): LaunchPack {
  return options?.pack ?? DEFAULT_LAUNCH_PACK;
}

/** The launch pack of a raw value: the default when absent, else the id or the reason it is refused. */
export function readLaunchPack(value: unknown): { pack: LaunchPack } | { error: string } {
  if (value === undefined) return { pack: DEFAULT_LAUNCH_PACK };
  const result = launchPackSchema.safeParse(value);
  if (result.success) return { pack: result.data };
  return { error: `pack: ${result.error.issues.map((i) => i.message).join('; ')}` };
}
