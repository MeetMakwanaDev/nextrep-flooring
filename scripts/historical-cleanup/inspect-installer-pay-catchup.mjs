import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";

function loadLocalEnv() {
  return Object.fromEntries(
    fs
      .readFileSync(".env.local", "utf8")
      .split(/\r?\n/)
      .filter((line) => /^[A-Za-z0-9_]+=/.test(line))
      .map((line) => {
        const index = line.indexOf("=");
        return [line.slice(0, index), line.slice(index + 1).replace(/^["']|["']$/g, "")];
      })
  );
}

const env = loadLocalEnv();
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
const jobNumbers = [413252, 413254, 413255, 413256, 413251, 413253, 413319, 413324, 413312, 413257];

const { data: jobs, error } = await supabase
  .from("jobs")
  .select(
    "id,job_number,status,job_phase,closeout_state,install_date,final_install_date,completion_date,closed_out_at,install_address,material_type,material_details,quantity,unit,installer_id,customers(id,name,address,city,state),installers(id,name,company,email)"
  )
  .in("job_number", jobNumbers)
  .order("job_number");

if (error) throw error;

const ids = (jobs ?? []).map((job) => job.id);
const { data: lines, error: lineError } = await supabase
  .from("job_line_items")
  .select("*")
  .in("job_id", ids)
  .order("line_order", { ascending: true });

if (lineError) throw lineError;

const { data: reviews, error: reviewError } = await supabase
  .from("installer_pay_reviews")
  .select("job_id,installer_id,work_date,status,estimated_pay,approved_pay,review_notes,approved_at,exported_at")
  .in("job_id", ids)
  .order("work_date", { ascending: true });

if (reviewError) throw reviewError;

const { data: rates, error: rateError } = await supabase
  .from("installer_pay_rules")
  .select("material_key,material_label,unit,rate_amount,is_active")
  .in("material_key", [
    "hwd-nail-install",
    "hwd-glue-install",
    "lvp-glue-install",
    "min-lvp-glue",
    "runner-stair",
  ])
  .order("material_key");

if (rateError) throw rateError;

console.log(
  JSON.stringify(
    {
      jobs,
      lines,
      reviews,
      rates,
    },
    null,
    2
  )
);
