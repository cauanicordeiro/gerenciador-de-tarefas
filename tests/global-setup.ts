import { execSync } from "child_process";
import { existsSync } from "fs";
import path from "path";

export default async function globalSetup() {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "test",
    DATABASE_URL: "file:./test.db",
    CHECKPOINT_DISABLE: "1",
  };

  // Em ambientes onde os engines do Prisma foram baixados manualmente,
  // aponta para eles para o `db push` não tentar baixar de novo.
  const enginesDir = path.join(process.cwd(), "node_modules", "@prisma", "engines");
  const schemaEngine = path.join(enginesDir, "schema-engine");
  const queryEngine = path.join(enginesDir, "libquery_engine.so.node");
  if (existsSync(schemaEngine)) env.PRISMA_SCHEMA_ENGINE_BINARY = schemaEngine;
  if (existsSync(queryEngine)) env.PRISMA_QUERY_ENGINE_LIBRARY = queryEngine;

  execSync("npx prisma db push --schema prisma/schema.test.prisma --skip-generate", {
    stdio: "inherit",
    env,
  });
}
