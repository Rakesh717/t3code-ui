import * as Schema from "effect/Schema";

import { useLocalStorage } from "../../hooks/useLocalStorage";

/** Account folders live where the `claude-accounts` CLI puts them, so both tools share logins. */
const ACCOUNTS_DIR = "~/.claude-accounts";

export const DEFAULT_ACCOUNT = "default";

const AccountNames = Schema.Array(Schema.String);
const NO_ACCOUNTS: typeof AccountNames.Type = [];

/** Device-local list of the names the user added; the active account itself is a server setting. */
export function useClaudeAccountNames() {
  const [names, setNames] = useLocalStorage("t3code.claudeAccounts", NO_ACCOUNTS, AccountNames);
  const addAccount = (name: string) => setNames((current) => [...current, name]);
  const removeAccount = (name: string) =>
    setNames((current) => current.filter((existing) => existing !== name));
  return { names, addAccount, removeAccount };
}

export function accountHomePath(name: string): string {
  return name === DEFAULT_ACCOUNT ? "" : `${ACCOUNTS_DIR}/${name}`;
}

/** `null` means the folder is not one of ours, such as a path typed into provider settings. */
export function accountNameForHomePath(homePath: string): string | null {
  const trimmed = homePath.trim();
  if (trimmed === "") return DEFAULT_ACCOUNT;
  if (!trimmed.startsWith(`${ACCOUNTS_DIR}/`)) return null;
  return trimmed.slice(ACCOUNTS_DIR.length + 1) || null;
}

export function readHomePath(config: unknown): string {
  if (typeof config === "object" && config !== null && "homePath" in config) {
    return typeof config.homePath === "string" ? config.homePath : "";
  }
  return "";
}

const VALID_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** Mirrors the CLI's own rule, and keeps `default` reserved for the built-in login. */
export function validateAccountName(
  name: string,
  existing: ReadonlyArray<string>,
): "ok" | "invalid" | "taken" {
  if (!VALID_NAME.test(name) || name === DEFAULT_ACCOUNT) return "invalid";
  return existing.includes(name) ? "taken" : "ok";
}
