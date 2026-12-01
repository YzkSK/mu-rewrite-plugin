import type { Core } from "./core";
import { parseRegistration } from "./parse/registration";
import type { RegistrationPage } from "./types";

/** 生きたページの履修登録を読む。操作は press や操作名で、読んだ結果の ref を使う */
export const readRegistration = (core: Core): Promise<RegistrationPage> => core.runLive(async (live) => parseRegistration(live.doc));
