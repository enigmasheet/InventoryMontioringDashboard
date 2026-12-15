"use client";

import { useEffect } from "react";
import Link from "next/link";
import { CircleExclamationPoint } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CircleExclamationPoint className="size-4 text-destructive" aria-hidden="true" />
            Something went wrong
          </CardTitle>
          <CardDescription>
            The dashboard could not load this view. The API may be temporarily unavailable.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button onClick={reset} size="lg">
            Try again
          </Button>
          <Link href="/dashboard" className={buttonVariants({ variant: "outline", size: "lg" })}>
            Back to dashboard
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
