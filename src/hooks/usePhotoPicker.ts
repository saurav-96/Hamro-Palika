import { useCallback, useState } from 'react';

export interface UsePhotoPickerOptions {
  multiple?: boolean;
  accept?: string;
}

export interface UsePhotoPickerResult {
  pickPhoto: (source?: 'prompt' | 'camera' | 'photos') => Promise<File[]>;
  isPicking: boolean;
  error: string | null;
}

function pickFilesViaWebInput(
  accept: string,
  multiple: boolean,
  capture?: boolean
): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.multiple = multiple;
    if (capture) {
      input.capture = 'environment';
    }

    let settled = false;
    const finish = (files: File[]) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(files);
    };

    input.onchange = () => {
      const selected = input.files ? Array.from(input.files) : [];
      finish(selected);
    };

    // Handle cancel on browsers that fire focus before change
    window.addEventListener(
      'focus',
      () => {
        setTimeout(() => {
          if (!settled) {
            const selected = input.files ? Array.from(input.files) : [];
            finish(selected);
          }
        }, 350);
      },
      { once: true }
    );

    input.click();
  });
}

export function usePhotoPicker(
  options: UsePhotoPickerOptions = {}
): UsePhotoPickerResult {
  const { multiple = true, accept = 'image/jpeg,image/png,image/webp' } =
    options;
  const [isPicking, setIsPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pickPhoto = useCallback(
    async (
      source: 'prompt' | 'camera' | 'photos' = 'prompt'
    ): Promise<File[]> => {
      setError(null);
      setIsPicking(true);

      try {
        return await pickFilesViaWebInput(
          accept,
          multiple && source !== 'camera',
          source === 'camera'
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to select photo.';
        if (!/cancel/i.test(message)) {
          setError(message);
        }
        return [];
      } finally {
        setIsPicking(false);
      }
    },
    [accept, multiple]
  );

  return { pickPhoto, isPicking, error };
}
