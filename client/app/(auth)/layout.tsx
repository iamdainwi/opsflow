import type { ReactNode } from 'react';
import { WorkflowIcon, ShieldCheckIcon } from 'lucide-react';
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-svh lg:grid-cols-[44%_1fr]">
      <section className="brand flex flex-col justify-between gap-8 p-6 text-white lg:p-16">
        <div className="flex items-center gap-3 text-xl font-semibold">
          <WorkflowIcon /> OpsFlow
        </div>
        <div className="hidden max-w-sm space-y-6 lg:block">
          <div className="text-xs font-semibold uppercase tracking-[.24em] text-teal-200">
            IT service desk
          </div>
          <h2 className="text-5xl leading-tight font-semibold tracking-tight">
            From request to delivery.
          </h2>
          <p className="text-lg leading-relaxed text-slate-200">
            Request access, equipment and software. Follow each decision and see
            when your request is ready.
          </p>
        </div>
        <div className="hidden items-center gap-2 text-sm text-teal-100 lg:flex">
          <ShieldCheckIcon size={18} /> Hosted by your organization
        </div>
      </section>
      <section className="flex items-center justify-center p-5 md:p-12">
        {children}
      </section>
    </main>
  );
}
