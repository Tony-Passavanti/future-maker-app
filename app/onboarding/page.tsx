import Image from "next/image";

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
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 p-6">
      {/* Logo — see docs/development/brand.md. */}
      <Image
        src="/LOGO_ANIMATED_ROCKET.svg"
        alt="Future Maker Studio"
        width={192}
        height={192}
        priority
      />
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle className="text-2xl">
            Set up your child&rsquo;s profile
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form action={completeOnboarding} className="flex flex-col gap-6">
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
                className="border-input bg-background h-9 rounded-md border px-3 text-sm shadow-sm"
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

            <fieldset className="flex flex-col gap-4">
              <legend className="text-sm font-medium">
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
    </main>
  );
}
