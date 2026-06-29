import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const repoRoot = process.cwd();
const DEFAULT_MARKER = "NSF-QA-SEED-2026-05-26";
const TODAY = "2026-05-26";

function readEnvFile(filePath) {
  const env = {};
  const raw = fs.readFileSync(filePath, "utf8");
  raw.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) return;
    const index = trimmed.indexOf("=");
    env[trimmed.slice(0, index).trim()] = trimmed
      .slice(index + 1)
      .trim()
      .replace(/^['"]|['"]$/g, "");
  });
  return env;
}

function parseArgs(argv) {
  const args = {
    apply: false,
    allowExisting: false,
    marker: DEFAULT_MARKER,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--apply") args.apply = true;
    else if (arg === "--allow-existing") args.allowExisting = true;
    else if (arg === "--marker") {
      const next = argv[index + 1];
      if (!next) throw new Error("--marker requires a value.");
      args.marker = next;
      index += 1;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return args;
}

function addDays(dateString, days) {
  const date = new Date(`${dateString}T12:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function isoAt(dateString, hour = 9) {
  return `${dateString}T${String(hour).padStart(2, "0")}:00:00.000-04:00`;
}

function markerNote(marker, label) {
  return `[${marker}] ${label}`;
}

function pickInstaller(installers, index = 0) {
  return installers[index % Math.max(installers.length, 1)] ?? null;
}

async function insertRow(supabase, table, payload, select = "*") {
  const { data, error } = await supabase.from(table).insert(payload).select(select).single();
  if (error) {
    throw new Error(`${table} insert failed: ${error.message}`);
  }
  return data;
}

async function insertRows(supabase, table, payloads) {
  if (payloads.length === 0) return [];
  const { data, error } = await supabase.from(table).insert(payloads).select("*");
  if (error) {
    throw new Error(`${table} insert failed: ${error.message}`);
  }
  return data ?? [];
}

async function upsertRows(supabase, table, payloads, onConflict) {
  if (payloads.length === 0) return [];
  const { data, error } = await supabase.from(table).upsert(payloads, { onConflict }).select("*");
  if (error) {
    throw new Error(`${table} upsert failed: ${error.message}`);
  }
  return data ?? [];
}

async function detectSchemaCapabilities(supabase) {
  const [{ error: scheduleEntryPoError }, { error: jobPoVisitsError }] = await Promise.all([
    supabase.from("job_schedule_entries").select("id, job_po_id, job_po_visit_id").limit(1),
    supabase.from("job_po_visits").select("id").limit(1),
  ]);

  return {
    scheduleEntriesJobPoId: !scheduleEntryPoError,
    scheduleEntriesJobPoVisitId: !scheduleEntryPoError,
    jobPoVisits: !jobPoVisitsError,
  };
}

async function findExistingSeedRows(supabase, marker) {
  const [{ data: jobs, error: jobsError }, { data: leads, error: leadsError }, { data: customers, error: customersError }] =
    await Promise.all([
      supabase
        .from("jobs")
        .select("id, job_number, status, job_phase, notes, customers(name)")
        .ilike("notes", `%${marker}%`)
        .order("created_at", { ascending: false }),
      supabase
        .from("sales_leads")
        .select("id, quote_number, lead_name, status, notes")
        .ilike("notes", `%${marker}%`)
        .order("created_at", { ascending: false }),
      supabase
        .from("customers")
        .select("id, name, email")
        .ilike("email", `%qa-seed-20260526%`)
        .order("created_at", { ascending: false }),
    ]);

  if (jobsError) throw jobsError;
  if (leadsError) throw leadsError;
  if (customersError) throw customersError;

  return {
    jobs: jobs ?? [],
    leads: leads ?? [],
    customers: customers ?? [],
  };
}

async function createCustomer(supabase, marker, key, label, address, city = "Wallingford", state = "CT") {
  const email = `qa-seed-20260526-${key}@example.test`;
  const { data: existing, error: existingError } = await supabase
    .from("customers")
    .select("id, name, phone, email, address, city, state")
    .eq("email", email)
    .maybeSingle();
  if (existingError) throw existingError;
  if (existing) return existing;

  return insertRow(
    supabase,
    "customers",
    {
      name: `QA Seed ${label}`,
      phone: `203-555-${key}`,
      email,
      address,
      city,
      state,
    },
    "id, name, phone, email, address, city, state"
  );
}

async function createJob(supabase, marker, customer, config) {
  const { data: existing, error: existingError } = await supabase
    .from("jobs")
    .select("id, job_number, status, job_phase")
    .eq("customer_id", customer.id)
    .ilike("notes", `%${marker}%`)
    .maybeSingle();
  if (existingError) throw existingError;
  if (existing) return existing;

  const job = await insertRow(
    supabase,
    "jobs",
    {
      customer_id: customer.id,
      job_type: config.jobType ?? "Install",
      material_type: config.materialType,
      material_details: markerNote(marker, config.materialDetails ?? config.label),
      material_location: config.materialLocation ?? null,
      quantity: config.quantity ?? null,
      unit: config.unit ?? null,
      install_address: config.installAddress ?? customer.address,
      install_date: config.installDate ?? null,
      final_install_date: config.finalInstallDate ?? config.installDate ?? null,
      arrival_window: config.arrivalWindow ?? null,
      status: config.status,
      job_phase: config.jobPhase,
      material_received: config.materialReceived ?? false,
      installer_id: config.installerId ?? null,
      installer_instructions: markerNote(marker, config.installerInstructions ?? "QA workflow test job."),
      notes: markerNote(marker, config.notes ?? config.label),
      dispatch_state: config.dispatchState ?? null,
      packet_printed_at: config.packetPrintedAt ?? null,
      dispatched_at: config.dispatchedAt ?? null,
      route_order: config.routeOrder ?? null,
      closeout_state: config.closeoutState ?? null,
      closed_out_at: config.closedOutAt ?? null,
      completion_date: config.completionDate ?? null,
      completion_waiver_signed: config.completionWaiverSigned ?? null,
      completion_spoke_to_customer: config.completionSpokeToCustomer ?? null,
      completion_no_waiver_reason: config.completionNoWaiverReason ?? null,
      customer_not_ready_until: null,
      customer_not_ready_note: null,
      is_multi_day: config.isMultiDay ?? false,
      multi_day_count: config.multiDayCount ?? null,
      rip_haul_required: config.ripHaulRequired ?? false,
      rip_haul_quantity: config.ripHaulQuantity ?? null,
      furniture_required: false,
      furniture_details: null,
      floor_prep_required: config.floorPrepRequired ?? false,
      floor_prep_details: config.floorPrepDetails ?? null,
    },
    "id, job_number, status, job_phase"
  );

  await insertRow(supabase, "job_events", {
    job_id: job.id,
    event_type: "qa.seed",
    event_label: "QA workflow seed",
    event_payload: {
      marker,
      scenario: config.label,
      created_for: "workflow display QA",
    },
  });

  return job;
}

async function createPoWithLines(supabase, marker, capabilities, job, config) {
  const poNumber = `${job.job_number}-${config.suffix}`;
  const { data: existingPo, error: existingPoError } = await supabase
    .from("job_pos")
    .select("id, po_number, status, schedule_date")
    .eq("job_id", job.id)
    .eq("po_number", poNumber)
    .maybeSingle();
  if (existingPoError) throw existingPoError;

  const po =
    existingPo ??
    (await insertRow(
      supabase,
      "job_pos",
      {
        job_id: job.id,
        po_number: poNumber,
        po_type: config.poType ?? "install",
        material_type: config.materialType,
        material_label: config.materialLabel ?? config.materialType,
        status: config.status ?? "draft",
        installer_id: config.installerId ?? null,
        schedule_date: config.scheduleDate ?? null,
        arrival_window: config.arrivalWindow ?? null,
        route_order: config.routeOrder ?? null,
        include_in_packet: config.includeInPacket ?? true,
        packet_printed_at: config.packetPrintedAt ?? null,
        dispatched_at: config.dispatchedAt ?? null,
        closed_out_at: config.closedOutAt ?? null,
        notes: markerNote(marker, config.notes ?? `${poNumber} QA work order`),
      },
      "id, po_number, status, schedule_date"
    ));

  const { count: existingLineCount, error: lineCountError } = await supabase
    .from("job_line_items")
    .select("id", { count: "exact", head: true })
    .eq("job_po_id", po.id);
  if (lineCountError) throw lineCountError;

  if ((existingLineCount ?? 0) > 0 && config.refreshLines !== false) {
    const { error: deleteLinesError } = await supabase.from("job_line_items").delete().eq("job_po_id", po.id);
    if (deleteLinesError) throw deleteLinesError;
  }

  if ((existingLineCount ?? 0) === 0 || config.refreshLines !== false) {
    const linePayloads = (config.lines ?? []).map((line, index) => ({
      job_id: job.id,
      job_po_id: po.id,
      line_order: index + 1,
      material_type: line.materialType ?? config.materialType,
      material_label: line.materialLabel ?? config.materialLabel ?? config.materialType,
      quantity: line.quantity ?? null,
      unit: line.unit ?? null,
      line_scope: line.scope ?? "Install",
      line_details: markerNote(marker, line.details ?? config.notes ?? `${poNumber} line`),
      include_in_packet: line.includeInPacket ?? true,
      is_primary: index === 0,
    }));
    await insertRows(supabase, "job_line_items", linePayloads);
  }

  let scheduleEntry = null;
  if (config.scheduleDate) {
    const existingScheduleQuery = supabase
      .from("job_schedule_entries")
      .select("id, schedule_date, job_po_id, job_po_visit_id")
      .eq("job_id", job.id)
      .eq("schedule_date", config.scheduleDate)
      .eq("stop_label", poNumber)
      .maybeSingle();
    const { data: existingSchedule, error: existingScheduleError } = await existingScheduleQuery;
    if (existingScheduleError) throw existingScheduleError;

    if (existingSchedule) {
      scheduleEntry = existingSchedule;
    } else {
      const schedulePayload = {
        job_id: job.id,
        installer_id: config.installerId ?? null,
        schedule_date: config.scheduleDate,
        arrival_window: config.arrivalWindow ?? null,
        route_order: config.routeOrder ?? null,
        stop_label: poNumber,
        is_active: true,
        notes: markerNote(marker, `${poNumber} scheduled QA visit`),
      };
      if (capabilities.scheduleEntriesJobPoId) {
        schedulePayload.job_po_id = po.id;
      }
      scheduleEntry = await insertRow(supabase, "job_schedule_entries", schedulePayload, "id, schedule_date");
    }

    if (capabilities.jobPoVisits) {
      const { data: existingVisit, error: existingVisitError } = await supabase
        .from("job_po_visits")
        .select("id")
        .eq("job_po_id", po.id)
        .eq("visit_number", config.visitNumber ?? 1)
        .maybeSingle();
      if (existingVisitError) throw existingVisitError;

      const visitPayload = {
        job_id: job.id,
        job_po_id: po.id,
        job_schedule_entry_id: scheduleEntry.id,
        visit_number: config.visitNumber ?? 1,
        visit_label: config.visitLabel ?? "Day 1",
        schedule_date: config.scheduleDate,
        installer_id: config.installerId ?? null,
        arrival_window: config.arrivalWindow ?? null,
        route_order: config.routeOrder ?? null,
        status: config.visitStatus ?? (config.status === "dispatched" ? "dispatched" : "ready_for_dispatch"),
        include_in_packet: config.includeInPacket ?? true,
        production_quantity: config.productionQuantity ?? null,
        production_unit: config.productionUnit ?? null,
        notes: markerNote(marker, `${poNumber} QA visit`),
      };

      let visit = null;
      if (existingVisit) {
        const { data: updatedVisit, error: visitUpdateError } = await supabase
          .from("job_po_visits")
          .update(visitPayload)
          .eq("id", existingVisit.id)
          .select("id")
          .single();
        if (visitUpdateError) throw visitUpdateError;
        visit = updatedVisit;
      } else {
        visit = await insertRow(supabase, "job_po_visits", visitPayload, "id");
      }

      if (capabilities.scheduleEntriesJobPoVisitId && visit?.id) {
        const { error: scheduleLinkError } = await supabase
          .from("job_schedule_entries")
          .update({
            job_po_id: po.id,
            job_po_visit_id: visit.id,
          })
          .eq("id", scheduleEntry.id);
        if (scheduleLinkError) throw scheduleLinkError;
      }
    }
  }

  return { po, scheduleEntry };
}

async function seedQuoteLead(supabase, marker, customer) {
  const { data: existingLead, error: existingLeadError } = await supabase
    .from("sales_leads")
    .select("id, quote_number, lead_name, status")
    .eq("customer_id", customer.id)
    .ilike("notes", `%${marker}%`)
    .maybeSingle();
  if (existingLeadError) throw existingLeadError;

  const lead =
    existingLead ??
    (await insertRow(
      supabase,
      "sales_leads",
      {
        customer_id: customer.id,
        salesperson_name: "Christopher",
        salesperson_email: "chrisharris0n492@gmail.com",
        lead_name: "QA Seed Quote Workspace",
        phone: customer.phone,
        email: customer.email,
        address_line1: customer.address,
        city: customer.city,
        state: customer.state,
        desired_material_type: "Carpet",
        status: "Quote Ready",
        quoted_amount: 2840,
        commission_amount: 120,
        notes: markerNote(marker, "Open quote lead for unified quote workspace QA."),
      },
      "id, quote_number, lead_name, status"
    ));

  const { count: quoteLineCount, error: quoteLineCountError } = await supabase
    .from("sales_quote_lines")
    .select("id", { count: "exact", head: true })
    .eq("lead_id", lead.id);
  if (quoteLineCountError) throw quoteLineCountError;

  if ((quoteLineCount ?? 0) === 0) {
    await insertRows(supabase, "sales_quote_lines", [
      {
        lead_id: lead.id,
        material_type: "Carpet",
        product_name: "QA Pattern Carpet",
        scope: "Install",
        quantity: 68,
        unit: "SY",
        minimum_sell: 2100,
        sell_price: 2440,
        commission_amount: 95,
        needs_review: false,
        notes: markerNote(marker, "Primary carpet quote line."),
      },
      {
        lead_id: lead.id,
        material_type: "General",
        product_name: "Rip & haul",
        scope: "Rip & Haul",
        quantity: 68,
        unit: "SY",
        minimum_sell: 300,
        sell_price: 400,
        commission_amount: 25,
        needs_review: false,
        notes: markerNote(marker, "Removal line for quote grouping."),
      },
    ]);
  }

  await insertRow(supabase, "sales_lead_activity", {
    lead_id: lead.id,
    activity_type: "Internal Note",
    summary: "QA seed quote ready",
    notes: markerNote(marker, "Use this lead to test quote workspace and line picker behavior."),
  });

  return lead;
}

async function seedInvoice(supabase, marker, customer, job, amount, paid = 0) {
  const invoiceNumber = `QA-${job.job_number}`;
  const balanceDue = amount - paid;
  const invoiceStatus = paid >= amount ? "Paid" : "Awaiting Payment";

  await upsertRows(
    supabase,
    "customer_financials",
    [
      {
        customer_id: customer.id,
        xero_contact_id: `QA-${customer.id.slice(0, 8)}`,
        xero_invoice_id: invoiceNumber,
        invoice_total: amount,
        amount_paid: paid,
        balance_due: balanceDue,
        invoice_status: invoiceStatus,
        last_synced_at: isoAt(TODAY, 12),
      },
    ],
    "customer_id"
  );

  const { data: existing, error: existingError } = await supabase
    .from("invoices")
    .select("id, invoice_number, invoice_total, balance_due")
    .eq("invoice_number", invoiceNumber)
    .maybeSingle();
  if (existingError) throw existingError;
  if (existing) return existing;

  return insertRow(
    supabase,
    "invoices",
    {
      customer_id: customer.id,
      invoice_number: invoiceNumber,
      invoice_status: invoiceStatus,
      invoice_date: TODAY,
      due_date: addDays(TODAY, 14),
      invoice_total: amount,
      amount_paid: paid,
      balance_due: balanceDue,
      xero_contact_name: customer.name,
      xero_contact_email: customer.email,
      reference_label: `Job ${job.job_number}`,
      notes: markerNote(marker, `QA invoice for job ${job.job_number}.`),
    },
    "id, invoice_number, invoice_total, balance_due"
  );
}

async function seedWorkflow(supabase, marker) {
  const capabilities = await detectSchemaCapabilities(supabase);
  const { data: installers, error: installerError } = await supabase
    .from("installers")
    .select("id, name, company, email")
    .order("name", { ascending: true });
  if (installerError) throw installerError;

  const installerA = pickInstaller(installers ?? [], 0);
  const installerB = pickInstaller(installers ?? [], 1);

  const customers = {
    quote: await createCustomer(supabase, marker, "4101", "Quote Lead", "101 QA Quote Ln"),
    ready: await createCustomer(supabase, marker, "4102", "Ready To Schedule", "102 QA Ready Rd"),
    scheduled: await createCustomer(supabase, marker, "4103", "Scheduled PO", "103 QA Calendar Ave"),
    dispatched: await createCustomer(supabase, marker, "4104", "Packet Dispatch", "104 QA Dispatch Dr"),
    closeout: await createCustomer(supabase, marker, "4105", "Closeout Ready", "105 QA Closeout Ct"),
    payable: await createCustomer(supabase, marker, "4106", "Completed Payable", "106 QA Payroll Pl"),
    service: await createCustomer(supabase, marker, "4107", "Service PO", "107 QA Service St"),
  };

  const lead = await seedQuoteLead(supabase, marker, customers.quote);

  const readyJob = await createJob(supabase, marker, customers.ready, {
    label: "Ready to schedule job",
    materialType: "LVP (Click)",
    quantity: 620,
    unit: "SF",
    status: "Customer to Call",
    jobPhase: "ready_to_schedule",
    materialReceived: true,
    materialLocation: "Warehouse A",
    notes: "Material ready, no scheduled PO yet.",
  });
  await createPoWithLines(supabase, marker, capabilities, readyJob, {
    suffix: "LVPCL",
    materialType: "LVP (Click)",
    materialLabel: "LVP Click",
    status: "draft",
    lines: [
      { materialType: "LVP (Click)", materialLabel: "LVP Click Install", quantity: 620, unit: "SF", scope: "Install" },
      { materialType: "General", materialLabel: "Rip & Haul Floating Floor", quantity: 620, unit: "SF", scope: "Rip & Haul" },
    ],
  });

  const scheduledDate = addDays(TODAY, 1);
  const scheduledJob = await createJob(supabase, marker, customers.scheduled, {
    label: "Scheduled PO job",
    materialType: "Carpet",
    quantity: 74,
    unit: "SY",
    installDate: scheduledDate,
    finalInstallDate: scheduledDate,
    arrivalWindow: "8 AM - 10 AM",
    installerId: installerA?.id ?? null,
    status: "Scheduled",
    jobPhase: "scheduled",
    materialReceived: true,
    materialLocation: "Received / warehouse",
    routeOrder: 1,
  });
  await createPoWithLines(supabase, marker, capabilities, scheduledJob, {
    suffix: "CPT",
    materialType: "Carpet",
    materialLabel: "Carpet",
    status: "ready_for_dispatch",
    installerId: installerA?.id ?? null,
    scheduleDate: scheduledDate,
    arrivalWindow: "8 AM - 10 AM",
    routeOrder: 1,
    productionQuantity: 74,
    productionUnit: "SY",
    lines: [
      { materialType: "Carpet", materialLabel: "Carpet Install", quantity: 74, unit: "SY", scope: "Install" },
    ],
  });

  const dispatchDate = TODAY;
  const dispatchedJob = await createJob(supabase, marker, customers.dispatched, {
    label: "Packet printed and dispatched job",
    materialType: "HWD",
    quantity: 410,
    unit: "SF",
    installDate: dispatchDate,
    finalInstallDate: dispatchDate,
    arrivalWindow: "10 AM - 12 PM",
    installerId: installerB?.id ?? installerA?.id ?? null,
    status: "Scheduled",
    jobPhase: "dispatched",
    materialReceived: true,
    materialLocation: "Staged for crew",
    dispatchState: "dispatched",
    packetPrintedAt: isoAt(TODAY, 7),
    dispatchedAt: isoAt(TODAY, 8),
    routeOrder: 2,
  });
  await createPoWithLines(supabase, marker, capabilities, dispatchedJob, {
    suffix: "HWD",
    materialType: "HWD",
    materialLabel: "Hardwood",
    status: "dispatched",
    installerId: installerB?.id ?? installerA?.id ?? null,
    scheduleDate: dispatchDate,
    arrivalWindow: "10 AM - 12 PM",
    routeOrder: 2,
    packetPrintedAt: isoAt(TODAY, 7),
    dispatchedAt: isoAt(TODAY, 8),
    visitStatus: "dispatched",
    productionQuantity: 410,
    productionUnit: "SF",
    lines: [
      { materialType: "HWD", materialLabel: "Hardwood Install", quantity: 410, unit: "SF", scope: "Install" },
      { materialType: "General", materialLabel: "Shoe Molding", quantity: 84, unit: "LF", scope: "Finish" },
    ],
  });

  const closeoutDate = addDays(TODAY, -1);
  const closeoutJob = await createJob(supabase, marker, customers.closeout, {
    label: "Closeout ready job",
    materialType: "CER",
    quantity: 145,
    unit: "SF",
    installDate: closeoutDate,
    finalInstallDate: closeoutDate,
    arrivalWindow: "9 AM - 11 AM",
    installerId: installerA?.id ?? null,
    status: "Scheduled",
    jobPhase: "completion_pending",
    materialReceived: true,
    dispatchState: "dispatched",
    packetPrintedAt: isoAt(closeoutDate, 7),
    dispatchedAt: isoAt(closeoutDate, 8),
    closeoutState: "ready_to_close",
    completionWaiverSigned: false,
    completionSpokeToCustomer: true,
    completionNoWaiverReason: "Customer declined signed waiver during QA seed.",
  });
  await createPoWithLines(supabase, marker, capabilities, closeoutJob, {
    suffix: "CER",
    materialType: "CER",
    materialLabel: "Ceramic",
    status: "dispatched",
    installerId: installerA?.id ?? null,
    scheduleDate: closeoutDate,
    arrivalWindow: "9 AM - 11 AM",
    packetPrintedAt: isoAt(closeoutDate, 7),
    dispatchedAt: isoAt(closeoutDate, 8),
    visitStatus: "dispatched",
    productionQuantity: 145,
    productionUnit: "SF",
    lines: [
      { materialType: "CER", materialLabel: "Ceramic Tile Install", quantity: 145, unit: "SF", scope: "Install" },
      { materialType: "General", materialLabel: "Rip & Haul Floating Floor", quantity: 100, unit: "SF", scope: "Rip & Haul" },
    ],
  });

  const payableDate = "2026-05-22";
  const payableInstaller = installerB ?? installerA;
  const payableJob = await createJob(supabase, marker, customers.payable, {
    label: "Completed payable job",
    materialType: "Carpet",
    quantity: 92,
    unit: "SY",
    installDate: payableDate,
    finalInstallDate: payableDate,
    completionDate: payableDate,
    arrivalWindow: "8 AM - 12 PM",
    installerId: payableInstaller?.id ?? null,
    status: "Complete",
    jobPhase: "closed",
    materialReceived: true,
    dispatchState: "dispatched",
    packetPrintedAt: isoAt(payableDate, 7),
    dispatchedAt: isoAt(payableDate, 8),
    closeoutState: "closed_out",
    closedOutAt: isoAt(payableDate, 16),
    completionWaiverSigned: false,
    completionSpokeToCustomer: true,
    completionNoWaiverReason: "No signed waiver for QA payroll seed.",
  });
  await createPoWithLines(supabase, marker, capabilities, payableJob, {
    suffix: "CPT",
    materialType: "Carpet",
    materialLabel: "Carpet",
    status: "closed_out",
    installerId: payableInstaller?.id ?? null,
    scheduleDate: payableDate,
    arrivalWindow: "8 AM - 12 PM",
    closedOutAt: isoAt(payableDate, 16),
    visitStatus: "closed_out",
    productionQuantity: 92,
    productionUnit: "SY",
    lines: [
      { materialType: "Carpet", materialLabel: "Carpet Install", quantity: 92, unit: "SY", scope: "Install" },
      { materialType: "General", materialLabel: "Basic Steps", quantity: 8, unit: "EA", scope: "Install" },
    ],
  });
  if (payableInstaller?.id) {
    await upsertRows(
      supabase,
      "installer_pay_reviews",
      [
        {
          job_id: payableJob.id,
          installer_id: payableInstaller.id,
          work_date: payableDate,
          status: "ready",
          estimated_pay: 368,
          approved_pay: 368,
          review_notes: markerNote(marker, "QA payable row seeded ready for payroll review."),
          approved_at: null,
          exported_at: null,
        },
      ],
      "job_id,installer_id,work_date"
    );
  }
  await seedInvoice(supabase, marker, customers.payable, payableJob, 4125, 1000);

  const serviceJob = await createJob(supabase, marker, customers.service, {
    label: "Explicit service PO job",
    materialType: "Service",
    quantity: null,
    unit: null,
    status: "Customer to Call",
    jobPhase: "ready_to_schedule",
    materialReceived: true,
    notes: "Explicit service PO should stay intentional and visible.",
  });
  await createPoWithLines(supabase, marker, capabilities, serviceJob, {
    suffix: "S",
    poType: "service",
    materialType: "Service",
    materialLabel: "Service",
    status: "draft",
    includeInPacket: true,
    notes: "Service callback / transition touch-up.",
    lines: [
      {
        materialType: "Service",
        materialLabel: "Service callback",
        quantity: 1,
        unit: "EA",
        scope: "Service",
        details: "Touch-up transition and customer callback.",
      },
    ],
  });

  return {
    marker,
    capabilities,
    installers: (installers ?? []).map((installer) => ({
      id: installer.id,
      name: installer.name,
      company: installer.company,
    })),
    lead,
    jobs: [
      { scenario: "ready_to_schedule", id: readyJob.id, job_number: readyJob.job_number },
      { scenario: "scheduled_po", id: scheduledJob.id, job_number: scheduledJob.job_number },
      { scenario: "packet_dispatched", id: dispatchedJob.id, job_number: dispatchedJob.job_number },
      { scenario: "closeout_ready", id: closeoutJob.id, job_number: closeoutJob.job_number },
      { scenario: "completed_payable", id: payableJob.id, job_number: payableJob.job_number },
      { scenario: "service_po", id: serviceJob.id, job_number: serviceJob.job_number },
    ],
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const env = readEnvFile(path.join(repoRoot, ".env.local"));
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.");
  }

  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  const existing = await findExistingSeedRows(supabase, args.marker);
  const existingCount = existing.jobs.length + existing.leads.length + existing.customers.length;

  if (!args.apply) {
    console.log(
      JSON.stringify(
        {
          mode: "dry-run",
          marker: args.marker,
          wouldCreate: {
            customers: 7,
            salesLeads: 1,
            salesQuoteLines: 2,
            jobs: 6,
            jobPos: 6,
            installerPayReviews: 1,
            invoices: 1,
          },
          existing,
          next: "Run with --apply to create the QA workflow seed batch.",
        },
        null,
        2
      )
    );
    return;
  }

  if (existingCount > 0 && !args.allowExisting) {
    console.log(
      JSON.stringify(
        {
          mode: "blocked",
          marker: args.marker,
          reason: "Seed rows with this marker already exist. Use --allow-existing only if you intentionally want another batch.",
          existing,
        },
        null,
        2
      )
    );
    process.exitCode = 1;
    return;
  }

  const manifest = await seedWorkflow(supabase, args.marker);
  const manifestPath = path.join(repoRoot, "exports", `qa-workflow-seed-${args.marker}.json`);
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  console.log(JSON.stringify({ mode: "applied", manifestPath, ...manifest }, null, 2));
}

await main();
