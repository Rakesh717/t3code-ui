import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import {
  defaultInstanceIdForDriver,
  ProviderDriverKind,
} from "@t3tools/contracts/providerInstance";
import { ChevronDownIcon, PlusIcon, XIcon } from "lucide-react";
import { T, useGT } from "gt-react";
import { useState } from "react";

import { requestConfirmDialog } from "~/confirmDialog";
import { usePrimaryEnvironment } from "~/state/environments";

import {
  useEnvironmentSettings,
  usePersistEnvironmentProviderInstanceMutation,
} from "../../hooks/useSettings";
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
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "../ui/menu";
import { toastManager } from "../ui/toast";
import {
  accountHomePath,
  accountNameForHomePath,
  DEFAULT_ACCOUNT,
  readHomePath,
  useClaudeAccountNames,
  validateAccountName,
} from "./claudeAccounts";

const CLAUDE_DRIVER = ProviderDriverKind.make("claudeAgent");
const CLAUDE_INSTANCE_ID = defaultInstanceIdForDriver(CLAUDE_DRIVER);

/** Switches the Claude login new chats use. The server settings remember which one is active. */
export function ClaudeAccountSwitcher() {
  const primary = usePrimaryEnvironment();
  if (primary === null) return null;
  return <Switcher environmentId={primary.environmentId} />;
}

function Switcher({ environmentId }: { readonly environmentId: EnvironmentId }) {
  const gt = useGT();
  const settings = useEnvironmentSettings(environmentId);
  const persist = usePersistEnvironmentProviderInstanceMutation(environmentId);
  const { names } = useClaudeAccountNames();
  const [managing, setManaging] = useState(false);

  const instance = settings.providerInstances?.[CLAUDE_INSTANCE_ID];
  const homePath = readHomePath(instance?.config);
  const current = accountNameForHomePath(homePath);
  // A folder set by hand in provider settings still shows, so the menu never claims the wrong account.
  const accounts = [
    DEFAULT_ACCOUNT,
    ...names,
    ...(current !== null && current !== DEFAULT_ACCOUNT && !names.includes(current)
      ? [current]
      : []),
  ];

  const switchTo = async (name: string) => {
    if (name === current) return;
    const confirmed = await requestConfirmDialog(
      gt`Switch Claude to the "${{ name }}" account? New chats will use it. Chats already running keep the old account until restarted.`,
    );
    if (confirmed !== true) return;
    const existingConfig =
      typeof instance?.config === "object" && instance.config !== null ? instance.config : {};
    const result = await persist({
      operation: "upsert",
      instanceId: CLAUDE_INSTANCE_ID,
      instance: {
        ...instance,
        driver: CLAUDE_DRIVER,
        config: { ...existingConfig, homePath: accountHomePath(name) },
      },
    });
    toastManager.add(
      result._tag === "Failure"
        ? { type: "error", title: gt`Could not switch Claude account` }
        : { type: "success", title: gt`Claude is now using "${{ name }}"` },
    );
  };

  return (
    <>
      <Menu>
        <MenuTrigger render={<Button variant="outline" size="xs" />}>
          {current ?? gt`custom`}
          <ChevronDownIcon aria-hidden />
        </MenuTrigger>
        <MenuPopup align="end">
          <MenuRadioGroup value={current ?? ""} onValueChange={(value) => void switchTo(value)}>
            {accounts.map((name) => (
              <MenuRadioItem key={name} value={name}>
                {name}
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
          <MenuSeparator />
          <MenuItem onClick={() => setManaging(true)}>
            <T>Manage accounts…</T>
          </MenuItem>
        </MenuPopup>
      </Menu>
      <ManageAccountsDialog open={managing} onOpenChange={setManaging} current={current} />
    </>
  );
}

function ManageAccountsDialog({
  open,
  onOpenChange,
  current,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly current: string | null;
}) {
  const gt = useGT();
  const { names, addAccount, removeAccount } = useClaudeAccountNames();
  const [draft, setDraft] = useState("");
  const name = draft.trim();
  const validity = name === "" ? "invalid" : validateAccountName(name, names);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            <T>Claude accounts</T>
          </DialogTitle>
          <DialogDescription>
            <T>
              Each account is its own Claude login. Add a name, switch to it, and sign in when T3
              asks.
            </T>
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <div className="grid gap-4">
            <ul className="grid gap-2">
              {names.map((account) => (
                <li
                  key={account}
                  className="flex items-center gap-2 rounded-lg border border-border p-2.5"
                >
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{account}</span>
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    disabled={account === current}
                    aria-label={
                      account === current
                        ? gt`Switch to another account before removing this one`
                        : gt`Remove account`
                    }
                    onClick={() => removeAccount(account)}
                  >
                    <XIcon />
                  </Button>
                </li>
              ))}
            </ul>
            <form
              className="flex items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (validity !== "ok") return;
                addAccount(name);
                setDraft("");
              }}
            >
              <Input
                aria-label={gt`Account name`}
                className="min-w-0 flex-1"
                placeholder={gt`e.g. work`}
                value={draft}
                aria-invalid={name !== "" && validity !== "ok"}
                onChange={(event) => setDraft(event.target.value)}
              />
              <Button type="submit" disabled={validity !== "ok"}>
                <PlusIcon />
                <T>Add</T>
              </Button>
            </form>
            {name !== "" && validity !== "ok" ? (
              <p className="text-xs text-destructive-foreground">
                {validity === "taken" ? (
                  <T>That name is already in the list.</T>
                ) : (
                  <T>Use letters, numbers, dots, dashes or underscores. "default" is reserved.</T>
                )}
              </p>
            ) : null}
          </div>
        </DialogPanel>
        <DialogFooter variant="bare">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            <T>Done</T>
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
