import { MAX_PHOTOS } from '../../domain/photos';
import { api } from '../../client/api';
import { Button } from '../ui/Button';
import { Field, Hint } from '../ui/Field';
import { useRepo } from './RepoContext';
import type { usePhotoDraft } from './usePhotoDraft';

export function PhotoField({ photos }: { photos: ReturnType<typeof usePhotoDraft> }) {
  const repo = useRepo();
  return (
    <fieldset className="my-3">
      <legend className="text-lg font-bold">Photos</legend>
      <ul className="flex flex-col gap-3">
        {photos.items.map((photo, index) => (
          <li key={photo.id} className="flex flex-wrap items-end gap-3">
            <img
              src={photo.preview ?? api.photoUrl(repo, photo.id)}
              alt={photo.alt || `Photo ${index + 1}`}
              className="size-20 rounded border border-line object-cover"
            />
            <div className="flex-1 basis-40">
              <Field label={`Description of photo ${index + 1}`}>
                <input value={photo.alt} onChange={(e) => photos.describe(photo.id, e.target.value)} />
              </Field>
            </div>
            <Button onClick={() => photos.remove(photo.id)} aria-label={`Remove photo ${index + 1}`}>Remove</Button>
          </li>
        ))}
      </ul>
      <div className="mt-3">
        <Field label="Add photos">
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={photos.preparing || photos.items.length >= MAX_PHOTOS}
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = '';
              if (files.length) void photos.add(files);
            }}
          />
        </Field>
      </div>
      <p role="status" className="my-1 text-sm font-semibold empty:hidden">
        {photos.preparing ? 'Preparing photos…' : photos.problem}
      </p>
      <Hint>Up to {MAX_PHOTOS}. Pictures are shrunk before saving to your repository.</Hint>
    </fieldset>
  );
}
