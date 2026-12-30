import { signedIn } from "./account";
import { api, unwrap } from "./client";
import type { SignupDraft } from "@/lib/vendor-setup";

/** The business you started adding and haven't created yet, kept in your account. */
export const getSignupDraft = async (): Promise<SignupDraft | null> => (await signedIn(() => unwrap(api.GET("/v1/vendor/signup-draft")))).data;
export const saveSignupDraft = async (body: SignupDraft): Promise<SignupDraft | null> => (await signedIn(() => unwrap(api.PUT("/v1/vendor/signup-draft", { body })))).data;
export const forgetSignupDraft = () => signedIn(() => unwrap(api.DELETE("/v1/vendor/signup-draft")));
