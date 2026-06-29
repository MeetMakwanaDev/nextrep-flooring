-- Optional one-time cleanup for launch:
-- align stored job_phase/status values with rows that are already terminal.

update public.jobs
set
  status = 'Complete',
  job_phase = 'closed',
  phase_updated_at = now()
where
  (closeout_state = 'closed_out' or closed_out_at is not null)
  and (
    coalesce(status, '') <> 'Complete'
    or coalesce(job_phase, '') <> 'closed'
  );

update public.jobs
set
  job_phase = 'cancelled',
  phase_updated_at = now()
where
  status = 'Cancelled'
  and coalesce(job_phase, '') <> 'cancelled';
