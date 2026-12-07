import { CircleAlertIcon } from 'lucide-react';
import { getErrorMessage } from '@/api';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export function QueryError({
  error,
  retry,
}: {
  error: unknown;
  retry?: () => void;
}) {
  return (
    <Alert variant="destructive">
      <CircleAlertIcon />
      <AlertTitle>Could not load this</AlertTitle>
      <AlertDescription>
        <p>{getErrorMessage(error)}</p>
        {retry && (
          <Button variant="outline" size="sm" className="mt-2" onClick={retry}>
            Try again
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}
