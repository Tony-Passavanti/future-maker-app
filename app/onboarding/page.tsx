import { ShieldCheck } from "lucide-react";

import { AuthEntryLayout } from "@/components/brand/AuthEntryLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CONSENT_SCOPES } from "@/lib/consent/scopes";

import { completeOnboarding } from "./actions";

const CURRENT_YEAR = new Date().getFullYear();
// Birth-year range covers ages ~5 to ~17, well around the 8-13 target window.
const BIRTH_YEAR_OPTIONS = Array.from(
  { length: 13 },
  (_, i) => CURRENT_YEAR - 5 - i,
);

export default function OnboardingPage() {
  return (
    <AuthEntryLayout
      title="Set up a child profile"
      supportingCopy="Create the profile and consent settings that keep game building parent-guided."
      eyebrow="Parent setup"
      showWordmark={false}
      footer={
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="size-4" aria-hidden="true" />
          Required consent choices stay visible before you continue.
        </span>
      }
    >
      <Card className="border-border/70 w-full rounded-lg border shadow-sm">
        <CardHeader>
          <CardTitle className="text-2xl">
            Set up your child&rsquo;s profile
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form action={completeOnboarding} className="flex flex-col gap-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="displayName">Child&rsquo;s display name</Label>
                <Input
                  id="displayName"
                  name="displayName"
                  type="text"
                  required
                  maxLength={50}
                />
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="birthYear">Birth year</Label>
                <select
                  id="birthYear"
                  name="birthYear"
                  required
                  defaultValue=""
                  className="border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 h-9 rounded-lg border px-3 text-sm shadow-sm outline-none focus-visible:ring-3"
                >
                  <option value="" disabled>
                    Select year
                  </option>
                  {BIRTH_YEAR_OPTIONS.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <fieldset className="border-border/70 bg-muted/20 flex flex-col gap-4 rounded-lg border p-4">
              <legend className="bg-card px-2 text-sm font-medium">
                Data &amp; research permissions
              </legend>
              {CONSENT_SCOPES.map((scope) => (
                <label
                  key={scope.key}
                  className="flex items-start gap-3 text-sm"
                  htmlFor={`scope-${scope.key}`}
                >
                  <input
                    id={`scope-${scope.key}`}
                    type="checkbox"
                    name="scopes"
                    value={scope.key}
                    defaultChecked={scope.defaultGranted}
                    className="mt-0.5 h-4 w-4"
                  />
                  <span className="flex flex-col gap-1">
                    <span className="font-medium">{scope.displayName}</span>
                    <span className="text-muted-foreground">
                      {scope.description}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>

            <Button type="submit">Continue</Button>
          </form>
        </CardContent>
      </Card>
    </AuthEntryLayout>
  );
}
