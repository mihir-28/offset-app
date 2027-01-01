# Feedback from the app

**Settings > Send feedback** creates an issue on GitHub, without the person needing a GitHub account:

```
Offset  ──>  relay (Cloudflare Worker)  ──>  issue on GitHub
```

GitHub only takes issues from an account, and a key inside the app could be pulled out and misused. So the key stays in the relay,
[`relay/worker.js`](../relay/worker.js). It belongs to a GitHub App that can touch issues in this one repository and nothing else.

While `feedbackRelay` in [`siteConfig`](../src/lib/siteConfig.ts) is empty, the same screen opens GitHub's own form with everything filled in.

## Day to day

| | |
|---|---|
| **What is left to do** | [Open issues](https://github.com/mihir-28/offset-app/issues) |
| **What is fixed** | [Closed issues](https://github.com/mihir-28/offset-app/issues?q=is%3Aissue+is%3Aclosed) |
| **To close one by fixing it** | Put `Fixes #12` in the commit message. GitHub closes it when the commit reaches `main` |

Everything sent from Offset is labelled `from the app`. Problems also get `bug`, ideas get `enhancement`, and both get what they are about, such as
`bills` or `reminders`.

**Issues are public.** If someone writes something private, edit it out, then delete the old version from the issue's edit history.

## Set it up once

This is for `mihir-28/offset-app`. It is here for a fork, or for starting again.

1. **Make a GitHub App** under **Settings > Developer settings > GitHub Apps**:
   - Webhook: turn **Active** off.
   - Repository permissions: **Issues, Read and write**. Leave everything else alone.
   - Where it can be installed: **Only on this account**.
2. Put its **App ID** in [`relay/wrangler.toml`](../relay/wrangler.toml). It isn't a secret.
3. Choose **Generate a private key**. A `.pem` file downloads.
4. Choose **Install App**, then **Only select repositories**, and pick this one.
5. From the `relay` folder, with a free [Cloudflare](https://dash.cloudflare.com/sign-up) account:

   ```sh
   npx wrangler login
   npx wrangler kv namespace create STORE     # put the id it prints in wrangler.toml
   npx wrangler deploy
   ```

6. Give the relay its key, then delete the file. In PowerShell:

   ```powershell
   Get-Content "$HOME\Downloads\<the key>.pem" -Raw | npx wrangler secret put PRIVATE_KEY
   ```

7. Put the address that `deploy` printed, with `/report` at the end, in `siteConfig` under `feedbackRelay`.

**Never commit the key.** If it leaks, delete it on the GitHub App's page and make another.

## Good to know

- **Limits** are at the top of `worker.js`: 5 an hour from one address, 60 a day in all.
- **It only answers Offset.** The addresses it accepts are under `ORIGINS` in `wrangler.toml`.
- **It is tested** as part of `npm test`, with a pretend GitHub.
