// The Vitest config for mutation testing (stryker.config.json). It leaves out
// the balance tests: they play hundreds of whole battles, and Stryker would
// re-run them for every mutant they reach. `pnpm test` still runs them.
//
// It also points every @jforge/<lib> import at the libs in Stryker's
// sandbox. Packages resolve through node_modules, which Stryker links to
// the original checkout, so without this a test importing a lib by its
// package name runs against the unmutated original and kills nothing.
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, mergeConfig, type Alias } from "vitest/config";
import base from "./vitest.config.ts";

const LIBS = fileURLToPath(new URL("./libs/", import.meta.url));

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** One alias per entry in each lib's package.json exports. */
function libAliases(): Alias[] {
  const aliases: Alias[] = [];
  for (const lib of readdirSync(LIBS)) {
    const pkg = JSON.parse(
      readFileSync(`${LIBS}${lib}/package.json`, "utf8"),
    ) as { name: string; exports: Record<string, string> };
    for (const [key, target] of Object.entries(pkg.exports)) {
      const from = pkg.name + key.slice(1);
      const to = `${LIBS}${lib}${target.slice(1)}`;
      aliases.push(
        from.endsWith("*")
          ? {
              find: new RegExp(`^${escape(from.slice(0, -1))}(.+)$`),
              replacement: to.replace("*", "$1"),
            }
          : { find: new RegExp(`^${escape(from)}$`), replacement: to },
      );
    }
  }
  return aliases;
}

export default mergeConfig(
  base,
  defineConfig({
    resolve: { alias: libAliases() },
    test: { exclude: ["**/*.balance.test.ts"] },
  }),
);
