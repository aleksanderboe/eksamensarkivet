import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { normalizeSupabaseUrl } from "../src/lib/supabaseUrl";

const email = process.argv[2]?.trim().toLowerCase();

if (!email) {
  console.error("Usage: npm run add-admin -- you@example.com");
  process.exit(1);
}

const url = normalizeSupabaseUrl(
  process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? "",
);
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error("Missing SUPABASE URL and SUPABASE_SERVICE_ROLE_KEY in .env");
  process.exit(1);
}

const supabase = createClient(url, serviceKey);

const { error } = await supabase.from("admin_users").upsert({ email });

if (error) {
  console.error(error.message);
  process.exit(1);
}

console.log(`Added admin: ${email}`);
console.log("Create a matching user in Supabase Auth if you have not already.");
