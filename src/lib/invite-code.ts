import { settings } from "./settings-storage";

const KEY = "gestao.invite-code";
const isCode = (code: string) => /^[A-Z0-9-]{3,24}$/.test(code);

/** Of who invited this person, until a company is registered in this device. */
export const inviteCode = {
  async keep(written: string): Promise<void> {
    const code = written.trim().toUpperCase();
    if (!isCode(code)) return;
    try {
      await settings.save(KEY, code);
    } catch {
      // Without storage, the invitation is only lost
    }
  },
  async read(): Promise<string | null> {
    try {
      const code = await settings.read(KEY);
      return code && isCode(code) ? code : null;
    } catch {
      return null;
    }
  },
  async clear(): Promise<void> {
    try {
      await settings.save(KEY, "");
    } catch {
      // There was nothing to forget
    }
  },
};
