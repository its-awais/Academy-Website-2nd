export interface Account { id: string; full_name: string; email: string; has_password: boolean; providers: Provider[] }
export type Provider = "google" | "facebook";
export interface AuthConfig { email_signup: boolean; email_login: boolean; password_reset: boolean; google: boolean; facebook: boolean }
export interface Challenge { challenge_id: string; email: string; expires_in: number; resend_in: number }
export interface SocialPending { provider: Provider; email: string | null; full_name: string; next: string }
export type Flow = "signup" | "social" | "reset";
