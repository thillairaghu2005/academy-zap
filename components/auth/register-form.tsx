"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, LoaderCircle } from "lucide-react";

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
import { authLinkClass } from "@/components/auth/auth-backdrop";
import { safeNext } from "@/components/auth/safe-redirect";
import { SocialSignIn } from "@/components/auth/social-sign-in";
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

export function RegisterForm({ next }: { next?: string }) {
  const router = useRouter();
  const { register, session, isLoading } = useSession();
  const [pending, setPending] = React.useState(false);
  // A valid `next` returns the learner to their intended surface; otherwise a
  // friendly confirmation step precedes the dashboard.
  const destination = next ? safeNext(next) : "/thank-you";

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
    <Card className="w-full">
      <CardHeader className="items-center gap-2 pt-8 text-center sm:px-8">
        <Logo size="lg" />
        <CardTitle as="h1" className="mt-2 text-2xl">Join the climb</CardTitle>
        <CardDescription>Create your free account.</CardDescription>
      </CardHeader>
      <CardContent className="sm:px-8 sm:pb-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <SocialSignIn next={next} />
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
                      placeholder="you@zapsters.dev"
                      autoComplete="email"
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
                      placeholder="8+ characters"
                      autoComplete="new-password"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                  {field.value ? (
                    <div className="mt-3" aria-live="polite">
                      <div className="flex items-center justify-between text-xs">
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
                              "inline-flex items-center gap-1 rounded-full border px-2 py-1 text-xs",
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
            <Button type="submit" className="mt-1 w-full" disabled={pending}>
              {pending && <LoaderCircle className="animate-spin" />}
              {pending ? "Creating account…" : "Create account"}
            </Button>
          </form>
        </Form>

        <p className="mt-4 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}
            className={authLinkClass}
          >
            Sign in
          </Link>
        </p>

      </CardContent>
    </Card>
  );
}
