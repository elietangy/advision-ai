import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const envPath = path.join(process.cwd(), ".env.local");
if (!fs.existsSync(envPath)) {
  console.error("Fichier .env.local introuvable.");
  process.exit(1);
}

const envText = fs.readFileSync(envPath, "utf8");
const match = envText.match(/^DATABASE_URL=(.+)$/m);
const url = match?.[1]?.trim().replace(/^['"]|['"]$/g, "");

if (!url || !url.startsWith("postgres")) {
  console.error("DATABASE_URL manquante ou invalide dans .env.local.");
  process.exit(1);
}

const sql = fs.readFileSync(path.join(process.cwd(), "db", "schema.postgres.sql"), "utf8");
const client = new pg.Client({ connectionString: url });

try {
  await client.connect();
  await client.query(sql);
  const res = await client.query(
    `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`
  );
  console.log("Migration PostgreSQL réussie ! Tables créées :", res.rows.map((r) => r.table_name).join(", "));
} finally {
  await client.end();
}
