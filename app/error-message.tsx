import { Alert, AlertDescription } from "@/components/ui/alert";

export function ErrorMessage({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <Alert variant="destructive">
      <AlertDescription>{text}</AlertDescription>
    </Alert>
  );
}
