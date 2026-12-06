# BrainZap Infrastructure & Deploy Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use px-subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Serve the BrainZap site from Firebase Hosting in GCP project `brainzup` at `brainzap.cybrainia.cz`, deployed by GitHub Actions through Workload Identity Federation. Pull requests get preview channels, and the production deploy refuses draft data.

**Architecture:** Terraform runs in two stages, copied from the proven `jakubkriz_tech/infra`. `infra/bootstrap` runs on local state and enables APIs and creates the state bucket. `infra/main` runs on GCS state and adds Firebase, the hosting site, the custom domain registration, WIF and a keyless deploy service account. The `cybrainia.cz` DNS zone belongs to the `jakubkriz_tech` repo, so the two DNS records go there in a separate PR.

**Tech Stack:** Terraform ≥ 1.9 (local: 1.17.2), `hashicorp/google` + `google-beta` providers `>= 6.0, < 8.0`, Firebase Hosting, firebase-tools 15.38.1, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-06-brainzap-rework-design.md`, section 8.

**This is plan 3 of 3.** Tasks 1–6 can run as soon as Plan 1 is merged. Task 8 (first production deploy) waits for Plan 2's final task, and the deploy workflow enforces that by itself.

---

## Known starting state (verified 2026-12-06, read-only)

Do not re-derive these; they were checked against the live project.

| Fact | Value |
|---|---|
| Project ID | `brainzup` (**not** brainzap; the owner chose to keep this ID) |
| Project number | `520313811383` |
| Created | 2023-11-01 |
| Billing | enabled |
| Owner account | `ceskytunak@gmail.com`, active in gcloud configuration `personal-config` |
| Firebase | **not added**, so `google_firebase_project` is a create, not an import |
| Buckets, service accounts, DNS zones | none |
| Enabled APIs | BigQuery family, Datastore, DNS, Logging, Monitoring, Storage, Service Usage, Cloud Trace |
| Missing APIs | `firebase`, `firebasehosting`, `iam`, `iamcredentials`, `sts`, `cloudresourcemanager` |
| `brainzap.web.app` | HTTP 404 (site ID probably free; Terraform will tell) |
| DNS for `cybrainia.cz` | Cloud DNS zone `cybrainia-cz` in project `cybrainia-web-prod-798154`, managed by `jakubkriz_tech/infra/main/dns.tf` |
| `brainzap.cybrainia.cz` | no record |

Terraform files in this plan passed `terraform init -backend=false && terraform validate` and `terraform fmt -check` on 2026-12-06. Workflow and Firebase config files were syntax-checked.

### Rules

- Terraform is the only way configuration changes. `gcloud` is used for read-only checks and for authentication only.
- Every `terraform apply` is shown to the owner as a plan first and applied only after their explicit yes.
- No service account keys, ever. GitHub authenticates through WIF.

All commands run from the repo root on a branch `feature/infra` unless stated otherwise. Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, omitted below for brevity.

---

### Task 1: Credentials for Terraform

- [ ] **Step 1: Confirm the gcloud account**

Run: `gcloud config get-value account`
Expected: `ceskytunak@gmail.com`. If not, run `gcloud config configurations activate personal-config`.

- [ ] **Step 2: Application Default Credentials.** This is interactive, so ask the owner to run it with the `!` prefix in the Claude Code prompt:

```bash
gcloud auth application-default login --account=ceskytunak@gmail.com
gcloud auth application-default set-quota-project brainzup
```

Expected: `Credentials saved to file` and `Quota project "brainzup" was added to ADC`.

- [ ] **Step 3: Confirm read access**

Run: `gcloud projects describe brainzup --format='value(projectNumber)'`
Expected: `520313811383`

---

### Task 2: Bootstrap (APIs and state bucket)

**Files:**
- Create: `infra/bootstrap/versions.tf`, `infra/bootstrap/variables.tf`, `infra/bootstrap/main.tf`, `infra/bootstrap/outputs.tf`

- [ ] **Step 1: Create `infra/bootstrap/versions.tf`**

```hcl
terraform {
  required_version = ">= 1.9"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = ">= 6.0, < 8.0"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}
```

- [ ] **Step 2: Create `infra/bootstrap/variables.tf`**

```hcl
variable "project_id" {
  description = "GCP project hosting BrainZap. The ID really is spelled brainzup (created 2023-11-01)."
  type        = string
  default     = "brainzup"
}

variable "region" {
  description = "Default region for regional resources"
  type        = string
  default     = "europe-west1"
}

variable "state_bucket_location" {
  description = "Multi-region for the Terraform state bucket. EU keeps state inside the EU."
  type        = string
  default     = "EU"
}
```

- [ ] **Step 3: Create `infra/bootstrap/main.tf`**

```hcl
# Bootstrap runs with LOCAL state, because it creates the bucket that infra/main
# uses as a backend. It is applied once and rarely touched again. Its local
# state file is gitignored; losing it only means re-importing two resources.

resource "google_project_service" "required" {
  for_each = toset([
    "cloudresourcemanager.googleapis.com",
    "serviceusage.googleapis.com",
    "iam.googleapis.com",
    "iamcredentials.googleapis.com",
    "sts.googleapis.com",
    "firebase.googleapis.com",
    "firebasehosting.googleapis.com",
  ])

  project = var.project_id
  service = each.value

  # Disabling an API on destroy can break unrelated resources in the project.
  disable_on_destroy = false
}

resource "google_storage_bucket" "tfstate" {
  name     = "${var.project_id}-tfstate"
  project  = var.project_id
  location = var.state_bucket_location

  # State files carry resource metadata and must never be world-readable.
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"

  # Terraform state is the one thing that cannot be rebuilt from the code.
  versioning {
    enabled = true
  }

  lifecycle {
    prevent_destroy = true
  }

  depends_on = [google_project_service.required]
}
```

- [ ] **Step 4: Create `infra/bootstrap/outputs.tf`**

```hcl
output "state_bucket" {
  description = "GCS bucket backing infra/main remote state"
  value       = google_storage_bucket.tfstate.name
}
```

- [ ] **Step 5: Init and plan**

```bash
cd infra/bootstrap
terraform init
terraform plan -out=bootstrap.tfplan
```

Expected: `Plan: 8 to add, 0 to change, 0 to destroy` (7 APIs + 1 bucket).

- [ ] **Step 6: Owner approves, then apply**

Run: `terraform apply bootstrap.tfplan`
Expected: `Apply complete! Resources: 8 added` and `state_bucket = "brainzup-tfstate"`.

- [ ] **Step 7: Verify (read-only)**

Run: `gcloud storage buckets describe gs://brainzup-tfstate --format='value(versioning_enabled,public_access_prevention)'`
Expected: `True	enforced`

- [ ] **Step 8: Commit.** The local `terraform.tfstate` and `*.tfplan` are gitignored. Do not force-add them.

```bash
cd ../..
git add infra/bootstrap/*.tf infra/bootstrap/.terraform.lock.hcl
git commit -m "feat(infra): bootstrap APIs and Terraform state bucket for brainzup"
```

---

### Task 3: Firebase, hosting site, custom domain, WIF

**Files:**
- Create: `infra/main/versions.tf`, `infra/main/variables.tf`, `infra/main/firebase.tf`, `infra/main/wif.tf`, `infra/main/outputs.tf`

- [ ] **Step 1: Create `infra/main/versions.tf`**

```hcl
terraform {
  required_version = ">= 1.9"

  backend "gcs" {
    bucket = "brainzup-tfstate"
    prefix = "infra/main"
  }

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = ">= 6.0, < 8.0"
    }
    google-beta = {
      source  = "hashicorp/google-beta"
      version = ">= 6.0, < 8.0"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}

# Firebase resources are only available in the beta provider.
provider "google-beta" {
  project = var.project_id
  region  = var.region

  # firebase.googleapis.com refuses user credentials without a quota project.
  # These two send the x-goog-user-project header that unblocks it. Harmless
  # under a service account, required under a human.
  user_project_override = true
  billing_project       = var.project_id
}
```

- [ ] **Step 2: Create `infra/main/variables.tf`**

```hcl
variable "project_id" {
  description = "GCP project hosting BrainZap. The ID really is spelled brainzup."
  type        = string
  default     = "brainzup"
}

variable "region" {
  description = "Default region for regional resources"
  type        = string
  default     = "europe-west1"
}

variable "github_repository" {
  description = "owner/repo allowed to impersonate the deploy service account via WIF"
  type        = string
  default     = "ceskytunak/brainzap"
}

variable "site_id" {
  description = "Firebase Hosting site ID. Globally unique across all of Firebase; if taken, use brainzap-web."
  type        = string
  default     = "brainzap"
}

variable "custom_domain" {
  description = "Public hostname. Temporary (spec section 1); the zone itself lives in the jakubkriz_tech repo."
  type        = string
  default     = "brainzap.cybrainia.cz"
}
```

- [ ] **Step 3: Create `infra/main/firebase.tf`**

```hcl
# Adds Firebase to the existing GCP project. Unlike cybrainia, brainzup has
# never had Firebase, so this is a create, not an import.
resource "google_firebase_project" "this" {
  provider = google-beta
  project  = var.project_id
}

# Firebase creates a DEFAULT_SITE automatically; it cannot be deleted, so it is
# not managed here. This named site is what the deploy pipeline targets.
resource "google_firebase_hosting_site" "main" {
  provider = google-beta
  project  = var.project_id
  site_id  = var.site_id

  depends_on = [google_firebase_project.this]
}

# Registers the hostname with Firebase. Firebase then reports the DNS records
# it needs in required_dns_updates (see outputs.tf). Those records are written
# in the jakubkriz_tech repo, which owns the cybrainia.cz zone.
resource "google_firebase_hosting_custom_domain" "main" {
  provider      = google-beta
  project       = var.project_id
  site_id       = google_firebase_hosting_site.main.site_id
  custom_domain = var.custom_domain

  # The records live in another repo, so do not block apply waiting for them.
  wait_dns_verification = false
}
```

- [ ] **Step 4: Create `infra/main/wif.tf`**

```hcl
resource "google_iam_workload_identity_pool" "github" {
  workload_identity_pool_id = "github-pool"
  display_name              = "GitHub Actions"
  description               = "Federated identities for GitHub Actions workflows"
}

resource "google_iam_workload_identity_pool_provider" "github" {
  workload_identity_pool_id          = google_iam_workload_identity_pool.github.workload_identity_pool_id
  workload_identity_pool_provider_id = "github-provider"
  display_name                       = "GitHub OIDC"

  attribute_mapping = {
    "google.subject"             = "assertion.sub"
    "attribute.repository"       = "assertion.repository"
    "attribute.repository_owner" = "assertion.repository_owner"
    "attribute.ref"              = "assertion.ref"
  }

  # Without this, ANY repository on GitHub could mint a token for this pool.
  # It is the single most important line in this file.
  attribute_condition = "assertion.repository == '${var.github_repository}'"

  oidc {
    issuer_uri = "https://token.actions.githubusercontent.com"
  }
}

resource "google_service_account" "deploy" {
  account_id   = "gha-hosting-deploy"
  display_name = "GitHub Actions: Firebase Hosting deploy"
  description  = "Impersonated via WIF by ${var.github_repository}. Has no keys."
}

# Only this repository may impersonate the service account.
resource "google_service_account_iam_member" "deploy_wif" {
  service_account_id = google_service_account.deploy.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.github.name}/attribute.repository/${var.github_repository}"
}

# Additive bindings only. google_project_iam_policy is authoritative and would
# wipe every other binding on the project, including the owner's.
resource "google_project_iam_member" "deploy_hosting_admin" {
  project = var.project_id
  role    = "roles/firebasehosting.admin"
  member  = "serviceAccount:${google_service_account.deploy.email}"
}

resource "google_project_iam_member" "deploy_serviceusage" {
  project = var.project_id
  role    = "roles/serviceusage.serviceUsageConsumer"
  member  = "serviceAccount:${google_service_account.deploy.email}"
}

# If a deploy fails on permissions, the next role to add is roles/firebase.viewer
# (firebase-tools reads project metadata before deploying). Add it as another
# google_project_iam_member. Never roles/editor.
```

- [ ] **Step 5: Create `infra/main/outputs.tf`**

```hcl
output "wif_provider" {
  description = "Full resource name for the workload_identity_provider input of google-github-actions/auth"
  value       = google_iam_workload_identity_pool_provider.github.name
}

output "deploy_service_account" {
  description = "Email of the service account GitHub Actions impersonates"
  value       = google_service_account.deploy.email
}

output "site_id" {
  description = "Firebase Hosting site serving BrainZap"
  value       = google_firebase_hosting_site.main.site_id
}

output "site_default_url" {
  description = "Default web.app URL, for verifying before DNS exists"
  value       = google_firebase_hosting_site.main.default_url
}

output "required_dns_updates" {
  description = "The DNS records Firebase wants for the custom domain. Copy them into jakubkriz_tech/infra/main/dns.tf."
  value       = google_firebase_hosting_custom_domain.main.required_dns_updates
}
```

- [ ] **Step 6: Init and plan**

```bash
cd infra/main
terraform init
terraform plan -out=main.tfplan
```

Expected: `Plan: 9 to add, 0 to change, 0 to destroy`. The nine are:
- the Firebase project, hosting site and custom domain (3),
- the WIF pool and provider (2),
- the service account and its WIF binding (2),
- the two project IAM members (2).

If the count differs, stop and show the owner the plan.

- [ ] **Step 7: Owner approves, then apply**

Run: `terraform apply main.tfplan`
Expected: `Apply complete! Resources: 9 added`.

**If the site ID is taken** (error mentions the site already exists or is reserved), re-plan with the fallback and apply after owner approval:
`terraform plan -var site_id=brainzap-web -out=main.tfplan`.
Then also change `"brainzap": ["brainzap"]` to `"brainzap": ["brainzap-web"]` in `.firebaserc` (Task 4), and `brainzap.web.app.` to `brainzap-web.web.app.` in Task 6.

- [ ] **Step 8: Record the outputs**

Run: `terraform output`
Expected:
- `site_default_url = "https://brainzap.web.app"`,
- `wif_provider = "projects/520313811383/locations/global/workloadIdentityPools/github-pool/providers/github-provider"`,
- `deploy_service_account = "gha-hosting-deploy@brainzup.iam.gserviceaccount.com"`,
- a `required_dns_updates` structure listing the desired records for `brainzap.cybrainia.cz`. Keep it for Task 6.

- [ ] **Step 9: Commit**

```bash
cd ../..
git add infra/main/*.tf infra/main/.terraform.lock.hcl
git commit -m "feat(infra): add Firebase Hosting site, custom domain and keyless WIF deploy identity"
```

---

### Task 4: Firebase Hosting configuration

**Files:**
- Create: `firebase.json`, `.firebaserc`
- Modify: `.github/workflows/ci.yml` (one step)

The headers are copied from cybrainia.cz. There is no `'unsafe-inline'`. Astro hydrates the React island with two inline scripts and one inline style, and the CSP allows exactly those by their sha256 hashes. Plan 1's `npm run csp:check` fails the deploy and preview workflows whenever a build's inline hashes differ from this file, e.g. after an Astro upgrade; it prints the directive values to paste. HSTS here leaves out `preload`, because preloading is decided for the apex `cybrainia.cz`, not per subdomain.

- [ ] **Step 1: Create `firebase.json`**

```json
{
  "hosting": [
    {
      "target": "brainzap",
      "public": "dist",
      "cleanUrls": true,
      "trailingSlash": false,
      "ignore": ["firebase.json", "**/.*", "**/node_modules/**"],
      "headers": [
        {
          "source": "**",
          "headers": [
            { "key": "X-Content-Type-Options", "value": "nosniff" },
            { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
            { "key": "X-Frame-Options", "value": "DENY" },
            { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
            { "key": "Strict-Transport-Security", "value": "max-age=31536000; includeSubDomains" },
            {
              "key": "Content-Security-Policy",
              "value": "default-src 'none'; script-src 'self' 'sha256-1BvDVWLr3QCC20uHhUDi27eDFVJpk1uMQJGIWKUks2I=' 'sha256-xKBggZ2csD5Lp4tQr9izOLUTCZc1Nf4gged/rUHQ2+Y='; style-src 'self' 'sha256-vv9IoKo7BSLbWcUHr3tNmfNVmm5L/9Cfn2H6LMk7/ow='; img-src 'self' data:; font-src 'self'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'; manifest-src 'self'"
            }
          ]
        },
        {
          "source": "/_astro/**",
          "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }]
        }
      ]
    }
  ]
}
```

- [ ] **Step 2: Create `.firebaserc`**

```text
{
  "projects": {
    "default": "brainzup"
  },
  "targets": {
    "brainzup": {
      "hosting": {
        "brainzap": ["brainzap"]
      }
    }
  }
}
```

- [ ] **Step 3: Smoke-deploy to a throwaway preview channel.** This never touches the live site and proves the site, target and permissions before CI exists:

```bash
npm ci && npm run build
npx --yes firebase-tools@15.38.1 hosting:channel:deploy smoke --only brainzap --project brainzup --expires 1d
```

Expected: `Channel URL (brainzap): https://brainzap--smoke-<hash>.web.app`. Open it. The draft banner is visible (expected while Plan 2 is open) and `/michacka` computes a blend.

- [ ] **Step 4: Check the headers on the channel**

Run: `curl -sI <channel URL>/michacka | grep -iE 'content-security-policy|strict-transport|x-frame'`
Expected: all three present. Then open `<channel URL>/michacka` in Chrome with DevTools open, compute a blend, and confirm the console shows no CSP violation.

- [ ] **Step 5: Check the CSP hashes in CI too**

Now that `firebase.json` exists, make pull-request CI fail on hash drift, e.g. a Dependabot bump of Astro, instead of only at deploy. In `.github/workflows/ci.yml`, replace the step `- run: npm run csp:hashes` with:

```yaml
      - run: npm run csp:check
```

Run: `npm run build && npm run csp:check`
Expected: `CSP hashes are up to date.` and exit 0.

- [ ] **Step 6: Commit**

```bash
git add firebase.json .firebaserc .github/workflows/ci.yml
git commit -m "feat(hosting): add Firebase Hosting config with strict security headers"
```

---

### Task 5: Deploy and preview workflows

**Files:**
- Create: `.github/workflows/deploy.yml`, `.github/workflows/preview.yml`

- [ ] **Step 1: Create `.github/workflows/deploy.yml`.** `BRAINZAP_REQUIRE_APPROVED: '1'` on the build step is the production gate from Plan 1.

```yaml
name: Deploy

on:
  push:
    branches: [main]

permissions:
  contents: read
  id-token: write # required for WIF; without it the OIDC token cannot be minted

concurrency:
  group: deploy-production
  cancel-in-progress: false

jobs:
  deploy:
    name: Firebase Hosting (production)
    runs-on: ubuntu-latest
    timeout-minutes: 15
    environment: production # gated on a required reviewer in repo settings
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1

      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version-file: .nvmrc
          cache: npm

      - run: npm ci

      - run: npm run check

      - run: npm test

      # The production gate: any data entry still in draft fails the build here.
      - name: Build (drafts refused)
        run: npm run build
        env:
          BRAINZAP_REQUIRE_APPROVED: '1'

      # The CSP in firebase.json pins the hashes of Astro's inline scripts; an
      # Astro upgrade that changes them must update firebase.json first.
      - run: npm run csp:check

      # Second, independent check: no page in the output may carry the draft banner.
      - name: Refuse draft output
        run: |
          if grep -rlq 'class="draft-banner"' dist; then
            echo "::error::dist contains the draft banner; refusing to deploy"
            exit 1
          fi

      # No credentials_json. No key file. The token lives one hour and is
      # scoped to this repository by the provider's attribute_condition.
      - name: Authenticate to Google Cloud
        uses: google-github-actions/auth@7c6bc770dae815cd3e89ee6cdf493a5fab2cc093 # v3.0.0
        with:
          workload_identity_provider: ${{ vars.WIF_PROVIDER }}
          service_account: ${{ vars.WIF_SERVICE_ACCOUNT }}

      - name: Deploy
        run: npx --yes firebase-tools@15.38.1 deploy --only hosting:brainzap --project brainzup --non-interactive
```

- [ ] **Step 2: Create `.github/workflows/preview.yml`.** Previews deliberately allow drafts; that is what they are for.

```yaml
name: Preview

on:
  pull_request:
    branches: [main]

permissions:
  contents: read
  id-token: write # WIF

concurrency:
  group: preview-${{ github.event.pull_request.number }}
  cancel-in-progress: true

jobs:
  preview:
    name: Firebase Hosting preview channel
    # Fork PRs get no OIDC token and must never reach the deploy identity.
    if: github.event.pull_request.head.repo.full_name == github.repository
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1

      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version-file: .nvmrc
          cache: npm

      - run: npm ci

      # Drafts ARE allowed here: previews exist to review unapproved content.
      # The draft banner is shown on every page while any draft exists.
      - run: npm run build

      # The CSP in firebase.json pins the hashes of Astro's inline scripts.
      - run: npm run csp:check

      - name: Authenticate to Google Cloud
        uses: google-github-actions/auth@7c6bc770dae815cd3e89ee6cdf493a5fab2cc093 # v3.0.0
        with:
          workload_identity_provider: ${{ vars.WIF_PROVIDER }}
          service_account: ${{ vars.WIF_SERVICE_ACCOUNT }}

      - name: Deploy preview channel
        run: |
          npx --yes firebase-tools@15.38.1 hosting:channel:deploy "pr-${{ github.event.pull_request.number }}" \
            --only brainzap --project brainzup --expires 7d --non-interactive --json > channel.json
          url=$(node -e 'const r=require("./channel.json").result; console.log(Object.values(r)[0].url)')
          echo "Preview: $url" >> "$GITHUB_STEP_SUMMARY"
```

- [ ] **Step 3: Set the repository variables.** These are not secrets: WIF identifiers are useless without the repository's OIDC token. Use the values from Task 3 Step 8.

```bash
gh variable set WIF_PROVIDER -R ceskytunak/brainzap --body "projects/520313811383/locations/global/workloadIdentityPools/github-pool/providers/github-provider"
gh variable set WIF_SERVICE_ACCOUNT -R ceskytunak/brainzap --body "gha-hosting-deploy@brainzup.iam.gserviceaccount.com"
```

Verify: `gh variable list -R ceskytunak/brainzap` lists both.

- [ ] **Step 4: Create the `production` environment with the owner as required reviewer.** Ask the owner before running it, because it changes repo settings:

```bash
OWNER_ID=$(gh api users/ceskytunak --jq .id)
gh api -X PUT repos/ceskytunak/brainzap/environments/production \
  -F "reviewers[][type]=User" -F "reviewers[][id]=$OWNER_ID" \
  -F "deployment_branch_policy[protected_branches]=false" \
  -F "deployment_branch_policy[custom_branch_policies]=true"
gh api -X POST repos/ceskytunak/brainzap/environments/production/deployment-branch-policies -f name=main
```

Verify: `gh api repos/ceskytunak/brainzap/environments/production --jq '.protection_rules[].type'` prints `required_reviewers` and `branch_policy`.

- [ ] **Step 5: Commit, push and open the PR**

```bash
git add .github/workflows/deploy.yml .github/workflows/preview.yml
git commit -m "ci: add WIF-authenticated production deploy and PR preview channels"
git push -u origin feature/infra
gh pr create --title "feat(infra): Firebase Hosting on brainzup with WIF deploys" --body "Implements plan 3 tasks 1–5. Production deploy is gated on approved data (plan 2) and on a required reviewer."
```

Expected: the PR's **Preview** job succeeds and its job summary shows `Preview: https://brainzap--pr-<n>-<hash>.web.app`.

- [ ] **Step 6: Merge only after the owner reviews.** On merge, **Deploy** starts and waits for environment approval. While Plan 2 is unfinished, the deploy **must fail** at "Build (drafts refused)". That failure is the gate working; nothing reaches production. Tell the owner to expect it.

---

### Task 6: DNS records (PR in the `jakubkriz_tech` repo)

**Repo:** `~/work/_ceskytunak/jakubkriz_tech` (it owns the `cybrainia.cz` zone)
**Files:**
- Modify: `infra/main/dns.tf` (append)

- [ ] **Step 1: Read what Firebase asked for.** In the brainzap repo:

Run: `cd infra/main && terraform output -json required_dns_updates`
Expected: a list of desired records for `brainzap.cybrainia.cz`. For a subdomain this is normally a `CNAME` to `brainzap.web.app.`. Some setups also show a `TXT` with `hosting-site=brainzap`. If Firebase offers an alternative set, pick one that does not put a CNAME and another record on the same name (DNS forbids that).

- [ ] **Step 2: Branch in `jakubkriz_tech`**

```bash
cd ~/work/_ceskytunak/jakubkriz_tech
git switch main && git pull --ff-only
git switch -c feature/brainzap-dns
```

- [ ] **Step 3: Append the records to `infra/main/dns.tf`.** New records start at TTL 300, as the file's own comment advises for fresh changes, so a mistake is cheap to fix. The shape below assumes the usual CNAME-only answer. Mirror Step 1's output exactly if it differs.

```hcl
# BrainZap (ceskytunak/brainzap) is served by the Firebase Hosting site
# `brainzap` in GCP project `brainzup`. These records are exactly what Firebase
# reported in that repo's `terraform output required_dns_updates`.
# TTL starts at 300 so a mistake is cheap to fix; raise to local.dns_ttl once
# the certificate is issued.
resource "google_dns_record_set" "brainzap_cname" {
  name         = "brainzap.${google_dns_managed_zone.primary.dns_name}"
  managed_zone = google_dns_managed_zone.primary.name
  type         = "CNAME"
  ttl          = 300
  rrdatas      = ["brainzap.web.app."]
}
```

- [ ] **Step 4: Plan in `jakubkriz_tech`**

Run: `cd infra/main && terraform init && terraform plan -out=brainzap-dns.tfplan`
Expected: `Plan: 1 to add, 0 to change, 0 to destroy`, or 2 to add if a TXT was required. **Anything to change or destroy means stop.**

- [ ] **Step 5: Owner approves, then apply**

Run: `terraform apply brainzap-dns.tfplan`

- [ ] **Step 6: Verify resolution**

Run: `dig +short brainzap.cybrainia.cz CNAME`
Expected: `brainzap.web.app.` (may take up to 5 minutes).

- [ ] **Step 7: Commit, push, PR in `jakubkriz_tech`**

```bash
cd ../..
git add infra/main/dns.tf
git commit -m "feat(dns): point brainzap.cybrainia.cz at the BrainZap Firebase site"
git push -u origin feature/brainzap-dns
gh pr create --title "feat(dns): brainzap.cybrainia.cz" --body "Adds the record Firebase Hosting requires for the BrainZap site (GCP project brainzup)."
```

---

### Task 7: Certificate and domain verification

- [ ] **Step 1: Wait for Firebase to verify ownership and issue the certificate** (minutes to a few hours). Check from the brainzap repo:

Run: `cd infra/main && terraform apply -refresh-only -auto-approve >/dev/null && terraform state show google_firebase_hosting_custom_domain.main | grep -E 'host_state|ownership_state|cert'`
Expected eventually: `host_state = "HOST_ACTIVE"` and `ownership_state = "OWNERSHIP_ACTIVE"`.

`-refresh-only` changes only the state file's view of reality, never infrastructure; it is safe without owner approval.

- [ ] **Step 2: Verify HTTPS**

Run: `curl -sS -o /dev/null -w '%{http_code} %{ssl_verify_result}\n' https://brainzap.cybrainia.cz/`
Expected: `404 0` before the first production deploy (valid certificate, empty site) or `200 0` after it.

- [ ] **Step 3: Raise the TTL (in `jakubkriz_tech`).** Change `ttl = 300` to `ttl = local.dns_ttl` in the BrainZap record(s), run plan (expected `1 to change`) and apply after owner approval. Then commit `chore(dns): raise brainzap TTL after certificate issuance` on the same PR branch, or on a follow-up branch if the PR has merged.

---

### Task 8: First production deploy (after Plan 2)

Prerequisite: Plan 2's final PR is merged, so `BRAINZAP_REQUIRE_APPROVED=1 npm run build` passes on `main`.

- [ ] **Step 1: Trigger.** The merge of Plan 2's PR starts **Deploy**. The owner approves the `production` environment in GitHub.

Run: `gh run list -R ceskytunak/brainzap --workflow Deploy --limit 1`
Expected: `completed  success`.

- [ ] **Step 2: Verify the live site**

```bash
curl -sS -o /dev/null -w '%{http_code}\n' https://brainzap.cybrainia.cz/
curl -sS https://brainzap.cybrainia.cz/ | grep -c draft-banner
curl -sI https://brainzap.cybrainia.cz/michacka | grep -i content-security-policy
```

Expected: `200`, `0` (no draft banner), and the CSP header.

- [ ] **Step 3: Let the smoke tests target a deployed URL.** Replace `playwright.config.ts` with this version. When `PLAYWRIGHT_BASE_URL` is set it uses that URL, starts no local server and skips the CSP spec (which serves `dist/` itself); otherwise it behaves exactly as before:

```ts
import { defineConfig, devices } from '@playwright/test';

// Locally: smoke and CSP tests run against the production build served by
// `astro preview`. With PLAYWRIGHT_BASE_URL set, the smoke tests run against
// that deployed URL instead and no local server starts. The CSP spec serves
// dist/ itself, so it only makes sense locally and is skipped in that mode.
const deployedUrl = process.env.PLAYWRIGHT_BASE_URL;

export default defineConfig({
  testDir: './e2e',
  testIgnore: deployedUrl ? ['**/csp.spec.ts'] : [],
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: deployedUrl ?? 'http://localhost:4322', trace: 'on-first-retry' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: deployedUrl
    ? undefined
    : {
        command: 'npm run preview -- --port 4322 --ignore-lock',
        url: 'http://localhost:4322',
        reuseExistingServer: false,
        timeout: 60_000,
      },
});
```

Run: `PLAYWRIGHT_BASE_URL=https://brainzap.cybrainia.cz npx playwright test`
Expected: `3 passed`.

Run: `npm run test:e2e` (it builds first)
Expected: `5 passed` (local mode unchanged: 3 smoke and 2 CSP).

```bash
git add playwright.config.ts
git commit -m "test(e2e): allow running smoke tests against a deployed URL"
```

- [ ] **Step 4: Check the browser console** on `/michacka` with Chrome DevTools: no CSP violations, and the calculator works.

---

### Task 9: Retire `brainzap-app`

- [ ] **Step 1: Ask the owner** to confirm archiving `ceskytunak/brainzap-app`. It becomes read-only and nothing is deleted.

- [ ] **Step 2: Point its README at the new repo, then archive**

```bash
gh repo edit ceskytunak/brainzap-app --description "Archived: superseded by https://github.com/ceskytunak/brainzap (https://brainzap.cybrainia.cz)"
gh repo archive ceskytunak/brainzap-app --yes
```

Verify: `gh repo view ceskytunak/brainzap-app --json isArchived --jq .isArchived` → `true`.

- [ ] **Step 3: Update the `ceskytunak/brainzap` repo homepage**, which still points at the dead `brainzap.space`:

```bash
gh repo edit ceskytunak/brainzap --homepage https://brainzap.cybrainia.cz --description "BrainZap! open-source caffeine capsule recipes and a dose-capped mixing calculator"
```

---

## Self-review against the spec

| Spec §8 item | Task |
|---|---|
| bootstrap: APIs and `brainzup-tfstate` bucket (EU, versioned, uniform access) | 2 |
| main: Firebase project, hosting site `brainzap` (fallback `brainzap-web`), custom domain | 3 |
| WIF limited to `ceskytunak/brainzap`, keyless SA with two roles, additive IAM | 3 |
| DNS in `jakubkriz_tech` with TTL handled per that file's comment | 6, 7 |
| ci (Plan 1), preview channels, production deploy with environment approval and SHA-pinned actions | 5 |
| `firebase.json` with cleanUrls and security headers | 4 |
| launch order: bootstrap → main → DNS → certificate → deploy | 2 → 3 → 6 → 7 → 8 |
| archive `brainzap-app` only after launch | 9 |
