"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { signup, type SignupState } from "./actions";

const initialSignupState: SignupState = {
  message: null,
  submissionId: 0,
};

export function SignupForm() {
  const [state, formAction, isPending] = useActionState(
    signup,
    initialSignupState,
  );

  return (
    <form
      key={state.submissionId}
      action={formAction}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          disabled={isPending}
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          disabled={isPending}
          required
          minLength={8}
        />
      </div>
      {state.message ? (
        <p aria-live="polite" className="text-destructive text-sm font-medium">
          {state.message}
        </p>
      ) : null}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Signing up" : "Sign up"}
      </Button>
    </form>
  );
}
