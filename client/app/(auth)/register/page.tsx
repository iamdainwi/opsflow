import { Suspense } from 'react';
import { Welcome } from '@/features/access';
export default function Page() {
  return (
    <Suspense>
      <Welcome register />
    </Suspense>
  );
}
