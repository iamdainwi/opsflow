import Link from 'next/link';
export default function Page() {
  return (
    <div className="panel stack max-w-2xl">
      <h1 className="text-2xl font-semibold">Using OpsFlow</h1>
      <p>
        Choose access, equipment or software in the{' '}
        <Link className="text-primary underline" href="/tickets/new">
          service catalog
        </Link>
        . Add a clear justification and leave out passwords.
      </p>
      <p>
        Track progress under Requests. If the reviewer asks for changes, edit
        the request and resubmit. Once IT delivers it, confirm delivery or
        describe any remaining issue.
      </p>
      <p>
        Reviewers can find pending decisions under My approvals. Once approved,
        the fulfillment owner records what was delivered. Only staff can read
        private notes, and the requester never sees them.
      </p>
      <p>
        Admins can invite teammates under Users and set working hours and
        routing in Workspace settings.
      </p>
    </div>
  );
}
