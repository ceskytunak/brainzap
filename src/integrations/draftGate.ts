import type { AstroIntegration } from 'astro';
import { fileURLToPath } from 'node:url';
import { requireApprovedFromEnv } from '../data/gate';
import { readDatasetFromDir } from '../data/readDataset';
import { assertNoDrafts } from '../data/schema';

/**
 * Validates the YAML data on every build, whether or not a page imports it,
 * and refuses drafts when BRAINZAP_REQUIRE_APPROVED=1 (the production deploy).
 */
export function draftGate(): AstroIntegration {
  return {
    name: 'brainzap-draft-gate',
    hooks: {
      'astro:config:setup': ({ command, config }) => {
        if (command !== 'build') return;
        const requireApproved = requireApprovedFromEnv(process.env.BRAINZAP_REQUIRE_APPROVED);
        const data = readDatasetFromDir(fileURLToPath(new URL('./src/data/', config.root)));
        if (requireApproved) assertNoDrafts(data);
      },
    },
  };
}
