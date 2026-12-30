"use client";

import { useEffect } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function AdminError({ error, retry }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Alert variant="destructive">
      <AlertTitle>This page didn’t load</AlertTitle>
      <AlertDescription>
        <p>The request failed on the server. Nothing you were editing was saved.</p>
        <Button variant="outline" onClick={() => retry()} className="mt-3">
          Try again
        </Button>
      </AlertDescription>
    </Alert>
  );
}
