type AuthStateScreenProps = {
  state: "checking" | "redirecting" | "loading";
  label?: string;
};

const STATE_LABELS: Record<AuthStateScreenProps["state"], string> = {
  checking: "Checking login...",
  redirecting: "Redirecting to login...",
  loading: "Loading...",
};

export default function AuthStateScreen({ state, label = STATE_LABELS[state] }: AuthStateScreenProps) {
  return (
    <main className="min-h-screen bg-[var(--app-bg)] p-8 text-sm font-medium text-[var(--ink-muted)]">
      {label}
    </main>
  );
}
