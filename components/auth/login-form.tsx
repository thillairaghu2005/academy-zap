"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";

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
import { authLinkClass } from "./auth-backdrop";
import { safeNext } from "./safe-redirect";
import { SocialSignIn } from "./social-sign-in";

// safeNext lives in ./safe-redirect.ts so this file is a pure component
// module for Vite/react-refresh Fast Refresh. Import safeNext from there
// (register-form.tsx already updated to do so).

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Enter a valid email address.")
    .email("Enter a valid email address.")
    .max(254, "Email address is too long."),
  password: z
    .string()
    .min(1, "Password is required.")
    .max(128, "Password is too long."),
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginForm({ next, oauthFailed }: { next?: string; oauthFailed?: boolean }) {
  const router = useRouter();
  const { login, session, isLoading } = useSession();
  const [pending, setPending] = React.useState(false);

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  // Already signed in? Straight back to where they were headed.
  React.useEffect(() => {
    if (!isLoading && session.status === "authenticated") {
      router.replace(safeNext(next));
    }
  }, [isLoading, session.status, router, next]);

  const onSubmit = async (values: LoginValues) => {
    setPending(true);
    try {
      await login(values);
      router.replace(safeNext(next));
    } catch (err) {
      form.setError("password", {
        message:
          err instanceof Error ? err.message : "Sign in failed. Please try again later.",
      });
    } finally {
      setPending(false);
    }
  };

  return (
    <Card className="w-full">
      <CardHeader className="items-center gap-2 pt-8 text-center sm:px-8">
        <Logo size="lg" />
         <CardTitle as="h1" className="mt-2 text-2xl">Welcome back</CardTitle>
        <CardDescription>
          Sign in to keep learning.
        </CardDescription>
      </CardHeader>
      <CardContent className="sm:px-8 sm:pb-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
            {oauthFailed ? (
              <p role="alert" className="text-sm text-destructive">
                Sign-in with that provider failed. Try again, or use your email and password.
              </p>
            ) : null}
            <SocialSignIn next={next} />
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
                      onChange={(event) => {
                        field.onChange(event);
                        form.clearErrors();
                      }}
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
                      placeholder="••••••••"
                      autoComplete="current-password"
                      {...field}
                      onChange={(event) => {
                        field.onChange(event);
                        form.clearErrors();
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Link href="/reset" className={`${authLinkClass} -mt-2 self-end text-sm`}>
              Forgot password?
            </Link>
            <Button type="submit" className="mt-1 w-full" disabled={pending}>
              {pending && <LoaderCircle className="animate-spin" />}
              {pending ? "Signing in…" : "Sign in"}
            </Button>
          </form>
        </Form>

        <p className="mt-4 text-center text-sm text-muted-foreground">
          New here?{" "}
          <Link
            href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"}
            className={authLinkClass}
          >
            Create an account
          </Link>
        </p>

      </CardContent>
    </Card>
  );
}
