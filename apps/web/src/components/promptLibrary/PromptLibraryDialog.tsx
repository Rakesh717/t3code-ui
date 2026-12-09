import { CheckIcon, CopyIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { msg, T, useGT } from "gt-react";
import { useId, useState } from "react";

import { useCopyToClipboard } from "~/hooks/useCopyToClipboard";

import { Button } from "../ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { filterPrompts, usePromptLibrary, type SavedPrompt } from "./promptLibraryStorage";

/** `null` is the list; `{ id: null }` is a new prompt. */
type Editing = { readonly id: string | null; readonly title: string; readonly body: string };

export function PromptLibraryDialog({
  open,
  onOpenChange,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  const { prompts, savePrompt, deletePrompt } = usePromptLibrary();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [query, setQuery] = useState("");

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setEditing(null);
          setQuery("");
        }
        onOpenChange(next);
      }}
    >
      <DialogPopup className="max-w-xl">
        {editing === null ? (
          <PromptList
            prompts={prompts}
            query={query}
            onQueryChange={setQuery}
            onNew={() => setEditing({ id: null, title: "", body: "" })}
            onEdit={(prompt) => setEditing(prompt)}
            onDelete={deletePrompt}
          />
        ) : (
          <PromptForm
            draft={editing}
            onCancel={() => setEditing(null)}
            onSave={(draft) => {
              savePrompt(draft);
              setEditing(null);
            }}
          />
        )}
      </DialogPopup>
    </Dialog>
  );
}

function PromptList({
  prompts,
  query,
  onQueryChange,
  onNew,
  onEdit,
  onDelete,
}: {
  readonly prompts: ReadonlyArray<SavedPrompt>;
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
  readonly onNew: () => void;
  readonly onEdit: (prompt: SavedPrompt) => void;
  readonly onDelete: (id: string) => void;
}) {
  const gt = useGT();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const { copyToClipboard, isCopied } = useCopyToClipboard<string>({
    timeout: 1500,
    target: {
      target: "prompt",
      unavailableMessage: msg("Clipboard API is unavailable while copying prompt."),
      failureMessage: msg("Failed to copy prompt to the clipboard."),
    },
    onCopy: setCopiedId,
  });
  const visible = filterPrompts(prompts, query);

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          <T>Prompt library</T>
        </DialogTitle>
        <DialogDescription>
          <T>Save prompts you reuse and copy one with a click. They stay on this device.</T>
        </DialogDescription>
      </DialogHeader>
      <DialogPanel>
        <div className="grid gap-3">
          <div className="flex items-center gap-2">
            <Input
              aria-label={gt`Search prompts`}
              className="min-w-0 flex-1"
              placeholder={gt`Search prompts`}
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
            />
            <Button onClick={onNew}>
              <PlusIcon />
              <T>New prompt</T>
            </Button>
          </div>
          {visible.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {prompts.length === 0 ? <T>No prompts yet.</T> : <T>No prompts match.</T>}
            </p>
          ) : (
            <ul className="grid gap-2">
              {visible.map((prompt) => (
                <li
                  key={prompt.id}
                  className="flex items-start gap-2 rounded-lg border border-border p-3"
                >
                  <button
                    type="button"
                    className="min-w-0 flex-1 cursor-pointer rounded-sm text-left outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    aria-label={gt`Copy prompt`}
                    onClick={() => copyToClipboard(prompt.body, prompt.id)}
                  >
                    <span className="block truncate text-sm font-medium">{prompt.title}</span>
                    <span className="mt-0.5 line-clamp-2 text-xs wrap-anywhere whitespace-pre-wrap text-muted-foreground">
                      {prompt.body}
                    </span>
                  </button>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      aria-label={gt`Copy prompt`}
                      onClick={() => copyToClipboard(prompt.body, prompt.id)}
                    >
                      {isCopied && copiedId === prompt.id ? <CheckIcon /> : <CopyIcon />}
                    </Button>
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      aria-label={gt`Edit prompt`}
                      onClick={() => onEdit(prompt)}
                    >
                      <PencilIcon />
                    </Button>
                    {confirmingDeleteId === prompt.id ? (
                      <Button
                        size="xs"
                        variant="destructive"
                        onClick={() => {
                          setConfirmingDeleteId(null);
                          onDelete(prompt.id);
                        }}
                        onBlur={() => setConfirmingDeleteId(null)}
                        autoFocus
                      >
                        <T>Delete?</T>
                      </Button>
                    ) : (
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        aria-label={gt`Delete prompt`}
                        onClick={() => setConfirmingDeleteId(prompt.id)}
                      >
                        <Trash2Icon />
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogPanel>
    </>
  );
}

function PromptForm({
  draft,
  onCancel,
  onSave,
}: {
  readonly draft: Editing;
  readonly onCancel: () => void;
  readonly onSave: (draft: Editing) => void;
}) {
  const gt = useGT();
  const formId = useId();
  const [title, setTitle] = useState(draft.title);
  const [body, setBody] = useState(draft.body);
  const canSave = title.trim() !== "" && body.trim() !== "";

  return (
    <>
      <DialogHeader>
        <DialogTitle>{draft.id === null ? <T>New prompt</T> : <T>Edit prompt</T>}</DialogTitle>
      </DialogHeader>
      <DialogPanel>
        <form
          id={formId}
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (canSave) onSave({ id: draft.id, title: title.trim(), body });
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor={`${formId}-title`}>
              <T>Title</T>
            </Label>
            <Input
              id={`${formId}-title`}
              placeholder={gt`Review this diff`}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              autoFocus
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`${formId}-body`}>
              <T>Prompt</T>
            </Label>
            <Textarea
              id={`${formId}-body`}
              rows={8}
              value={body}
              onChange={(event) => setBody(event.target.value)}
            />
          </div>
        </form>
      </DialogPanel>
      <DialogFooter variant="bare">
        <Button variant="outline" onClick={onCancel}>
          <T>Cancel</T>
        </Button>
        <Button type="submit" form={formId} disabled={!canSave}>
          <T>Save</T>
        </Button>
      </DialogFooter>
    </>
  );
}
