import { redirect } from "next/navigation";

// Only auth-with-child visitors reach this RSC; the proxy redirects unauth → /login
// and auth-no-child → /onboarding before this renders. See proxy.ts.
export default function Home() {
  redirect("/my-account");
}
