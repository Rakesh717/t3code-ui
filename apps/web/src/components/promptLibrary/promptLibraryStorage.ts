import * as Schema from "effect/Schema";

import { useLocalStorage } from "../../hooks/useLocalStorage";
import { randomUUID } from "../../lib/utils";

const SavedPrompt = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  body: Schema.String,
  updatedAt: Schema.Number,
});
export type SavedPrompt = typeof SavedPrompt.Type;

const PromptLibrary = Schema.Array(SavedPrompt);
const EMPTY_LIBRARY: typeof PromptLibrary.Type = [];

/** Device-local on purpose: a custom frontend must not depend on server or bridge changes. */
export function usePromptLibrary() {
  const [prompts, setPrompts] = useLocalStorage(
    "t3code.promptLibrary",
    EMPTY_LIBRARY,
    PromptLibrary,
  );

  const savePrompt = (draft: { id: string | null; title: string; body: string }) => {
    const updatedAt = Date.now();
    setPrompts((current) =>
      draft.id !== null && current.some((prompt) => prompt.id === draft.id)
        ? current.map((prompt) =>
            prompt.id === draft.id
              ? { ...prompt, title: draft.title, body: draft.body, updatedAt }
              : prompt,
          )
        : [{ id: randomUUID(), title: draft.title, body: draft.body, updatedAt }, ...current],
    );
  };
  const deletePrompt = (id: string) => {
    setPrompts((current) => current.filter((prompt) => prompt.id !== id));
  };

  return { prompts, savePrompt, deletePrompt };
}

/** Case-insensitive match on title or body; an empty query keeps everything. */
export function filterPrompts(
  prompts: ReadonlyArray<SavedPrompt>,
  query: string,
): ReadonlyArray<SavedPrompt> {
  const needle = query.trim().toLowerCase();
  if (needle === "") return prompts;
  return prompts.filter(
    (prompt) =>
      prompt.title.toLowerCase().includes(needle) || prompt.body.toLowerCase().includes(needle),
  );
}
