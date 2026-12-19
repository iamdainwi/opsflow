'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { http, getErrorMessage } from '@/api';
type Attachment = { id: string; userId: string; name: string; type: string };
export function Attachments({
  ticketId,
  userId,
  admin,
}: {
  ticketId: string;
  userId: string;
  admin: boolean;
}) {
  const url = '/tickets/' + ticketId + '/files';
  const cache = useQueryClient();
  const files = useQuery({
    queryKey: [url],
    queryFn: async () => (await http.get<Attachment[]>(url)).data,
  });
  const action = useMutation({
    mutationFn: async (input: File | string | Attachment) => {
      if (typeof input === 'string') await http.delete(url + '/' + input);
      else if (input instanceof File) {
        if (input.size > 2097152)
          throw new Error('Choose an image under 2 MiB');
        const reader = new FileReader();
        const encoded = await new Promise<string>((resolve, reject) => {
          reader.onload = () => resolve(String(reader.result).split(',')[1]);
          reader.onerror = reject;
          reader.readAsDataURL(input);
        });
        await http.post(url, { name: input.name, data: encoded });
      } else {
        const { data } = await http.get(url + '/' + input.id);
        const link = document.createElement('a');
        link.download = input.name;
        link.href = 'data:' + input.type + ';base64,' + data.data;
        link.click();
        return;
      }
      await cache.invalidateQueries();
    },
  });
  return (
    <div className="panel stack">
      <label>
        Attachments{' '}
        <span className="hint">
          PNG or JPEG up to 2 MiB · Visible to the requester
        </span>
        <input
          type="file"
          disabled={action.isPending}
          accept="image/png,image/jpeg"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) action.mutate(file);
            e.target.value = '';
          }}
        />
      </label>
      {files.data?.map((f) => (
        <div className="flex justify-between gap-2 text-sm" key={f.id}>
          <button
            className="truncate text-primary underline"
            onClick={() => action.mutate(f)}
          >
            {f.name}
          </button>
          {(admin || userId === f.userId) && (
            <button
              onClick={() =>
                confirm('Delete this attachment?') && action.mutate(f.id)
              }
            >
              Delete
            </button>
          )}
        </div>
      ))}
      {(files.error || action.error) && (
        <p role="alert">{getErrorMessage(files.error || action.error)}</p>
      )}
    </div>
  );
}
