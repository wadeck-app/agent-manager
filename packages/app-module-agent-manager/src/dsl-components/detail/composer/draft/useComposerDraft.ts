import { useRef, useState } from 'react';
import { clearInFlight, getDraft, setDraft } from './draftStore.js';
import type { AttachedImage } from '../images/types.js';
import { useAttachImages } from '../images/useAttachImages.js';

type AttachInput = Parameters<typeof useAttachImages>[0];

interface DraftInput {
  sessionId: string;
  limits: AttachInput['limits'];
  reencode: AttachInput['reencode'];
  onProblems: (problems: string[]) => void;
  onNotes: (notes: string[]) => void;
}

/** The text and the attached images of the message being written, kept per session (draftStore), with the attach pipeline and the count of attaches still decoding. */
export function useComposerDraft({ sessionId, limits, reencode, onProblems, onNotes }: DraftInput) {
  const [text, setText] = useState(() => getDraft(sessionId).text);
  const [images, setImages] = useState<AttachedImage[]>(() => getDraft(sessionId).images);
  // The text and images as they are NOW: an attach that finishes later adds to these, never to the snapshot of the render that started it.
  const current = useRef({ text, images });
  const change = (nextText: string, nextImages: AttachedImage[]): void => {
    // An edited text is a new message: the id kept for the previous send is forgotten.
    if (nextText !== current.current.text) {
      clearInFlight(sessionId);
    }
    current.current = { text: nextText, images: nextImages };
    setText(nextText);
    setImages(nextImages);
    setDraft(sessionId, { text: nextText, images: nextImages });
  };
  const addImage = (image: AttachedImage, maxImages: number): boolean => {
    const { text: nowText, images: nowImages } = current.current;
    if (nowImages.length >= maxImages) {
      return false;
    }
    change(nowText, [...nowImages, image]);
    return true;
  };
  const attachFiles = useAttachImages({ getCurrent: () => current.current, addImage, limits, onProblems, onNotes, reencode });
  // Number of attaches still decoding: Send waits for them, else the message would leave without the image the user just pasted.
  const [attaching, setAttaching] = useState(0);
  const attach = async (files: readonly File[]): Promise<void> => {
    setAttaching((count) => count + 1);
    try {
      await attachFiles(files);
    } finally {
      setAttaching((count) => count - 1);
    }
  };
  return {
    text,
    images,
    attaching,
    attach,
    setText: (next: string) => change(next, current.current.images),
    removeImage: (id: string) => change(current.current.text, current.current.images.filter((image) => image.id !== id)),
    clear: () => change('', []),
  };
}
