"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

/** The same components on either surface; only the tokens around them change. */
export function ComponentSamples({ id, controlClass, buttonSize }) {
  return (
    <div className="grid gap-12 md:grid-cols-2">
      <div className="flex flex-col items-start gap-8">
        <div className="flex flex-wrap gap-3">
          <Button size={buttonSize}>Save changes</Button>
          <Button size={buttonSize} variant="outline">
            Cancel
          </Button>
          <Button size={buttonSize} variant="ghost">
            Skip
          </Button>
          <Button size={buttonSize} variant="destructive">
            Delete
          </Button>
          <Button size={buttonSize} disabled>
            Unavailable
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge>Default</Badge>
          <Badge variant="secondary">Secondary</Badge>
          <Badge variant="outline">Outline</Badge>
          <Badge variant="destructive">Destructive</Badge>
        </div>
        <Dialog>
          <DialogTrigger render={<Button size={buttonSize} variant="outline" />}>Open a dialog</DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Discard this draft?</DialogTitle>
              <DialogDescription>The changes since your last save will be lost.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>Keep editing</DialogClose>
              <DialogClose render={<Button variant="destructive" />}>Discard draft</DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Card className="w-full">
          <CardHeader>
            <CardTitle>Card title</CardTitle>
            <CardDescription>One supporting sentence.</CardDescription>
          </CardHeader>
          <CardContent>Card content</CardContent>
        </Card>
      </div>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor={`${id}-email`}>Email</FieldLabel>
          <Input
            id={`${id}-email`}
            type="email"
            autoComplete="off"
            spellCheck={false}
            className={controlClass}
          />
          <FieldDescription>For order updates only.</FieldDescription>
        </Field>
        <Field data-invalid>
          <FieldLabel htmlFor={`${id}-phone`}>Phone</FieldLabel>
          <Input
            id={`${id}-phone`}
            type="tel"
            autoComplete="off"
            defaultValue="0803"
            aria-invalid
            aria-describedby={`${id}-phone-error`}
            className={controlClass}
          />
          <FieldError id={`${id}-phone-error`}>Enter all 11 digits, such as 0803 000 0000.</FieldError>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-note`}>Delivery note</FieldLabel>
          <Textarea id={`${id}-note`} />
        </Field>
      </FieldGroup>
    </div>
  );
}
