"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { MessageScreen } from "@/components/shared/message-screen";

export default function StorefrontError({ error, retry }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <MessageScreen
      title="This page didn’t load"
      action={
        <Button size="xl" onClick={() => retry()}>
          Try again
        </Button>
      }
    >
      Something failed on our side. Trying again usually fixes it.
    </MessageScreen>
  );
}
