import { NextResponse } from "next/server";
import { googleConfig } from "@/server/google";
import { effectiveSsoConfig } from "@/server/sso";
import { isFirstRun, signupEnabled } from "@/server/signup";

// Which sign-in buttons the login screen should show. Booleans and
// labels only; no configuration detail leaks to signed-out callers.
export async function GET() {
  const google = googleConfig();
  const { oidc, saml } = await effectiveSsoConfig().catch(() => ({ oidc: null, saml: null }));
  const firstRun = process.env.DISABLE_LOGIN ? false : await isFirstRun().catch(() => false);
  return NextResponse.json({
    google: google.signinEnabled,
    oidc: oidc ? { label: oidc.label } : null,
    saml: saml && saml.idpCertificate ? { label: saml.label } : null,
    signup: signupEnabled() || firstRun,
    firstRun,
  });
}
