"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Logo } from "@velvetrace/ui";
import { api } from "@/lib/api";

export default function SignupPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<boolean | null>(null);
  const [firstRun, setFirstRun] = useState(false);

  useEffect(() => {
    api<{ signup?: boolean; firstRun?: boolean }>("/api/auth/providers")
      .then((p) => { setOpen(Boolean(p.signup)); setFirstRun(Boolean(p.firstRun)); })
      .catch(() => setOpen(false));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      await api("/api/auth/signup", {
        method: "POST",
        body: JSON.stringify({ username, password, displayName: displayName || undefined }),
      });
      router.push("/getting-started");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the account");
      setBusy(false);
    }
  };

  return (
    <main className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
          <a href="/" style={{ display: "flex", alignItems: "center", gap: 10, color: "inherit", textDecoration: "none" }}>
            <Logo size={36} />
            <span style={{ fontSize: 20, fontWeight: 700, letterSpacing: "-.01em" }}>velvetrace</span>
          </a>
        </div>
        <h1 style={{ fontSize: 24, margin: "0 0 4px" }}>{firstRun ? "Create the admin account" : "Create your account"}</h1>
        <p className="muted" style={{ marginTop: 0, marginBottom: 24 }}>
          {firstRun
            ? "This server has no accounts yet. The first account you create here runs it."
            : "Free. Add a site, paste one script tag, and see who visits, people and AI agents alike."}
        </p>
        {open === false ? (
          <p className="muted" role="status">Sign-up is closed on this server. Ask its owner for an account.</p>
        ) : (
          <>
            <div className="field" style={{ marginBottom: 14 }}>
              <label htmlFor="username">Username</label>
              <input id="username" className="input" value={username} autoComplete="username"
                minLength={3} maxLength={32} onChange={(e) => setUsername(e.target.value)} required />
            </div>
            <div className="field" style={{ marginBottom: 14 }}>
              <label htmlFor="displayName">Your name (optional)</label>
              <input id="displayName" className="input" value={displayName} autoComplete="name"
                maxLength={80} onChange={(e) => setDisplayName(e.target.value)} />
            </div>
            <div className="field" style={{ marginBottom: 18 }}>
              <label htmlFor="password">Password</label>
              <input id="password" className="input" type="password" value={password} autoComplete="new-password"
                minLength={10} onChange={(e) => setPassword(e.target.value)} required />
              <span className="small muted">At least 10 characters.</span>
            </div>
            {error && <p className="error-text" role="alert">{error}</p>}
            <Button variant="primary" type="submit" disabled={busy || open === null}
              style={{ width: "100%", justifyContent: "center", height: 40 }}>
              {busy ? "Creating account" : "Create account"}
            </Button>
          </>
        )}
        <p className="small muted" style={{ marginTop: 18, marginBottom: 0, textAlign: "center" }}>
          Already have an account? <a href="/login">Sign in</a>
        </p>
      </form>
    </main>
  );
}
