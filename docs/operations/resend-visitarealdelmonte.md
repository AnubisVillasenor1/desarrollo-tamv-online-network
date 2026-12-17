# Resend + visitarealdelmonte.online: deployment runbook

This repository implements the server-side Resend transport for Better Auth email verification and password recovery. Code configuration does **not** prove that the domain is verified, credentials are present, or delivery works in production.

## Canonical production configuration

Set these values in the production environment of the Vercel project that actually serves the application:

| Variable | Value |
|---|---|
| `APP_URL` | `https://visitarealdelmonte.online` |
| `BETTER_AUTH_URL` | `https://visitarealdelmonte.online` |
| `RESEND_EMAIL_DOMAIN` | `visitarealdelmonte.online` |
| `AUTH_EMAIL_FROM` | `TAMV Online Network <no-reply@visitarealdelmonte.online>` |
| `RESEND_API_KEY` | Secret API key created in Resend; never commit it |
| `AUTH_EMAIL_REPLY_TO` | Optional monitored address on the domain |

Configure the same canonical origin for every production deployment that should generate account links. Preview deployments should not silently generate production links unless that is an intentional policy.

## Domain and DNS steps

1. In Resend, add `visitarealdelmonte.online` under Domains and select the region intended for the project.
2. Copy the exact DNS records Resend displays for domain verification and DKIM, plus its recommended SPF/return-path record if shown. Do not invent record values or replace existing MX/TXT records blindly.
3. In Hostinger DNS, add those exact records. Preserve existing business-email MX records and merge SPF policy rather than publishing multiple SPF TXT records at the same hostname.
4. Wait for DNS propagation, then run verification in Resend. The sender must remain disabled for production until Resend reports the domain verified.
5. Create a restricted Resend API key, store it only in Vercel Production environment variables, and redeploy after setting variables.
6. Test sign-up verification and password reset using a controlled mailbox. Check Resend delivery events and spam placement. Confirm expired/used links are rejected and never log the action URLs or tokens.

## Application safeguards

- The transport rejects malformed recipients and non-HTTPS action links outside local development.
- Action-link origin must match the configured canonical origin.
- If `RESEND_EMAIL_DOMAIN` is configured, `AUTH_EMAIL_FROM` must use that exact domain. A mismatched sender fails closed before calling Resend.
- Provider errors expose status only; message bodies, recipient addresses, action URLs, and tokens must not be written to logs.
- Email verification expires after one hour. Password reset revokes existing sessions.

## Not verified by a code change

This repository change cannot verify DNS, create a Resend account/domain, access the API key, update Vercel environment variables, or prove a production email was delivered. Those steps require the connected Resend/Hostinger/Vercel accounts and a controlled end-to-end test. Do not mark email delivery production-ready until each step has evidence.
