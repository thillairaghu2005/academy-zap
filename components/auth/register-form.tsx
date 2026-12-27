"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, GitBranch, Globe2, LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Logo } from "@/components/layout/logo";
import { useSession } from "@/components/providers/session-provider";
import { safeNext } from "@/components/auth/safe-redirect";
import { trackConversion } from "@/lib/analytics";
import { cn } from "@/lib/utils";

const registerSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters.")
    .max(48, "Display name is too long."),
  email: z
    .email("Enter a valid email address.")
    .max(254, "Email address is too long."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password is too long.")
    .regex(/[A-Z]/, "Password must include an uppercase letter.")
    .regex(/\d/, "Password must include a number.")
    .regex(/[^A-Za-z0-9]/, "Password must include a special character."),
});

type RegisterValues = z.infer<typeof registerSchema>;

export function RegisterForm({ next, plan }: { next?: string; plan?: string }) {
  const router = useRouter();
  const { register, session, isLoading } = useSession();
  const [pending, setPending] = React.useState(false);
  const [shakeCount, setShakeCount] = React.useState(0);
  const normalizedPlan = plan === "pro" || plan === "teams" ? plan : undefined;
  // A valid `next` returns the learner to their intended surface; a selected
  // paid plan routes to billing; otherwise a confirmation step precedes the dashboard.
  const destination = next ? safeNext(next) : normalizedPlan ? `/checkout/billing?plan=${normalizedPlan}` : "/thank-you";

  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { display_name: "", email: "", password: "" },
  });

  React.useEffect(() => {
    if (!isLoading && session.status === "authenticated") {
      router.replace(destination);
    }
  }, [isLoading, session.status, router, destination]);

  const onSubmit = async (values: RegisterValues) => {
    setPending(true);
    try {
      await register(values);
      trackConversion("signup_success", next ? "register_next" : "register_direct");
      router.push(destination);
    } catch (err) {
      setShakeCount((c) => c + 1);
      form.setError("email", {
        message: err instanceof Error ? err.message : "Sign up failed. Please try again later.",
      });
    } finally {
      setPending(false);
    }
  };

  const password = useWatch({ control: form.control, name: "password", defaultValue: "" });
  const checks = [
    { label: "8+ characters", valid: password.length >= 8 },
    { label: "Uppercase letter", valid: /[A-Z]/.test(password) },
    { label: "Number", valid: /\d/.test(password) },
    { label: "Special character", valid: /[^A-Za-z0-9]/.test(password) },
  ];
  const strength = checks.filter((check) => check.valid).length;
  const strengthLabel = strength <= 1 ? "Weak" : strength === 2 ? "Fair" : strength === 3 ? "Good" : "Strong";

  return (
    <Card
      key={shakeCount > 0 ? `shake-${shakeCount}` : "idle"}
      className={cn(
        "w-full max-w-md border-border bg-card shadow-sm",
        shakeCount > 0 && "animate-error-shake",
      )}
    >
      <CardHeader className="items-center gap-2 pb-6 pt-8 text-center">
        <Logo size="lg" linkTo={null} />
        <CardTitle as="h1" className="mt-2 text-xl">Create your account</CardTitle>
          <CardDescription>
            {normalizedPlan
              ? `Create your account to continue with the ${normalizedPlan === "pro" ? "Pro" : "Teams"} plan.`
              : "Start with a structured learning path, then prove your skill through hands-on practice."}
          </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit, () => setShakeCount((c) => c + 1))} className="flex flex-col gap-4">
            <div className="grid gap-2 sm:grid-cols-2">
              <Button type="button" variant="outline" disabled>
                <Globe2 /> Google sign-in (coming soon)
              </Button>
              <Button type="button" variant="outline" disabled>
                <GitBranch /> GitHub sign-in (coming soon)
              </Button>
            </div>
            <div className="relative py-1 text-center text-[11px] text-muted-foreground before:absolute before:left-0 before:right-0 before:top-1/2 before:border-t before:border-border"><span className="relative bg-card px-3">or use your email</span></div>
            <FormField
              control={form.control}
              name="display_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Display name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Ada Zap"
                      autoComplete="name"
                      className="h-10"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      placeholder="you@example.com"
                      autoComplete="email"
                      className="h-10"
                      {...field}
                    />
                  </FormControl>
                   <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <PasswordInput
                      placeholder="8+ characters with a number and symbol"
                      autoComplete="new-password"
                      className="h-10"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                  {field.value ? (
                    <div className="mt-3" aria-live="polite">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-muted-foreground">Password strength</span>
                        <span className="font-semibold text-primary">{strengthLabel}</span>
                      </div>
                      <div className="mt-1.5 grid grid-cols-4 gap-1" aria-hidden="true">
                        {checks.map((check) => (
                          <span
                            key={check.label}
                            className={cn(
                              "h-1 rounded-full",
                              check.valid ? "bg-primary" : "bg-border",
                            )}
                          />
                        ))}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {checks.map((check) => (
                          <span
                            key={check.label}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[10px]",
                              check.valid
                                ? "border-primary/40 bg-primary/10 text-primary font-medium"
                                : "border-border text-muted-foreground",
                            )}
                          >
                            <Check className="size-3" />
                            {check.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </FormItem>
              )}
            />
            <Button type="submit" variant="default" className="mt-1 h-10 w-full" disabled={pending}>
              {pending && <LoaderCircle className="animate-spin" />}
              {pending ? "Creating account…" : "Create account"}
            </Button>
          </form>
        </Form>

        <p className="mt-5 text-center text-xs text-muted-foreground">
          Already have an account?{" "}
          <Link
            href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}
            className="font-medium text-primary hover:underline"
          >
            Sign in
          </Link>
        </p>

      </CardContent>
    </Card>
  );
}
