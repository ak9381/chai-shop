#!/usr/bin/env bash
# One-time Google Cloud setup for Chai Shop on Cloud Run, for the project OWNER to run in Cloud Shell.
#
#   git clone https://github.com/ak9381/chai-shop && cd chai-shop && bash ops/gcp-setup.sh
#
# Safe to run again: every step checks first and skips what already exists.
# It creates no keys and prints no secrets. GitHub Actions gets short-lived tokens through
# Workload Identity Federation, limited to this repository's main branch and release.yml.
#
# What it does, in order:
#   1. enables the Cloud Run, Artifact Registry, IAM, IAM Credentials and STS APIs
#   2. creates the Artifact Registry docker repository `chai-shop`
#   3. creates two service accounts: chai-shop-run (the shop runs as it; no roles) and
#      chai-shop-deploy (GitHub Actions deploys as it)
#   4. first deploy of main, by hand, so the shop is open before any gated run (public, min 0)
#   5. grants the deploy account only: run.developer on the chai-shop service, serviceAccountUser
#      on chai-shop-run, artifactregistry.writer on the chai-shop repository
#   6. creates the Workload Identity Pool `github` and the OIDC provider `chai-shop`, with an
#      attribute condition: owner id + repository ak9381/chai-shop + ref main + release.yml + dispatch
#   7. lets only that repository's tokens act as the deploy account (workloadIdentityUser)
#   8. prints the two repository VARIABLES to set (not secrets)
#
# Spend: Cloud Run with min-instances 0 and max-instances 2, and a few small images in Artifact
# Registry. No Cloud Build. Paid from the project's hackathon credit.
set -euo pipefail

PROJECT="${PROJECT:-ship-gate}"
REGION="${REGION:-us-central1}"
SERVICE="chai-shop"
AR_REPO="chai-shop"
IMAGE="${REGION}-docker.pkg.dev/${PROJECT}/${AR_REPO}/chai-shop"
GITHUB_REPO="ak9381/chai-shop"
GITHUB_OWNER_ID="161385666" # numeric id of the GitHub account ak9381 (public; survives a rename)
POOL="github"
PROVIDER="chai-shop"
RUN_SA_NAME="chai-shop-run"
DEPLOY_SA_NAME="chai-shop-deploy"
RUN_SA="${RUN_SA_NAME}@${PROJECT}.iam.gserviceaccount.com"
DEPLOY_SA="${DEPLOY_SA_NAME}@${PROJECT}.iam.gserviceaccount.com"

say() { printf '\n== %s\n' "$*"; }

gcloud config set project "$PROJECT" >/dev/null
PROJECT_NUMBER="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')"

say "1. APIs"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com iam.googleapis.com \
  iamcredentials.googleapis.com sts.googleapis.com

say "2. Artifact Registry repository ${AR_REPO}"
if ! gcloud artifacts repositories describe "$AR_REPO" --location "$REGION" >/dev/null 2>&1; then
  gcloud artifacts repositories create "$AR_REPO" --location "$REGION" --repository-format docker \
    --description "Chai Shop demo images, each tagged with the Ship Gate approved digest"
else
  echo "exists"
fi

say "3. Service accounts"
if ! gcloud iam service-accounts describe "$RUN_SA" >/dev/null 2>&1; then
  gcloud iam service-accounts create "$RUN_SA_NAME" --display-name "Chai Shop runtime (no roles)"
else
  echo "exists: $RUN_SA"
fi
if ! gcloud iam service-accounts describe "$DEPLOY_SA" >/dev/null 2>&1; then
  gcloud iam service-accounts create "$DEPLOY_SA_NAME" --display-name "Chai Shop deploy from GitHub Actions (WIF)"
else
  echo "exists: $DEPLOY_SA"
fi

say "4. First deploy of main (by hand, so the shop is open before any gated run)"
if gcloud run services describe "$SERVICE" --region "$REGION" >/dev/null 2>&1 && [ "${FORCE_FIRST_DEPLOY:-0}" != "1" ]; then
  echo "service exists; skipped (FORCE_FIRST_DEPLOY=1 to redeploy main)"
else
  [ -f tools/pack-artefact.js ] || { echo "run this from the chai-shop repository root"; exit 1; }
  git switch main >/dev/null 2>&1 || true
  # Same path as CI: pack the artefact, build the image from the unpacked bytes.
  work="$(mktemp -d)"
  node tools/pack-artefact.js "$work/main.tgz"
  hex="$(sha256sum "$work/main.tgz" | cut -d' ' -f1)"
  mkdir -p "$work/ctx" && tar -xzf "$work/main.tgz" -C "$work/ctx" && mkdir -p "$work/ctx/package/vendor"
  # Build and push with Cloud Build, inside Google's network. A docker push from Cloud Shell to
  # Artifact Registry was refused ("connection refused") on 4 Dec 2026; Cloud Build avoids that path.
  cat > "$work/cloudbuild.yaml" <<YAML
steps:
- name: gcr.io/cloud-builders/docker
  args: ["build", "--build-arg", "SHIPGATE_DIGEST=ungated first deploy of main, artefact sha256:${hex}", "-t", "${IMAGE}:main-first", "."]
images: ["${IMAGE}:main-first"]
YAML
  gcloud builds submit "$work/ctx/package" --config "$work/cloudbuild.yaml" --quiet
  ref="${IMAGE}@$(gcloud artifacts docker images describe "${IMAGE}:main-first" --format='value(image_summary.digest)')"
  # --allow-unauthenticated: the shop is a public page. If an org policy blocks allUsers this step
  # fails; the shop then needs that policy exception, or stays private.
  gcloud run deploy "$SERVICE" --region "$REGION" --image "$ref" \
    --service-account "$RUN_SA" --allow-unauthenticated \
    --min-instances 0 --max-instances 2 --cpu 1 --memory 256Mi \
    --labels "shipgate-digest=first-deploy-not-gated" --quiet
  gcloud run services describe "$SERVICE" --region "$REGION" --format='value(status.url)'
fi

say "5. Roles for the deploy account (only what release.yml needs)"
# run.developer on this one service: deploy revisions, tag them, move traffic. Not run.admin:
# the pipeline never changes who can call the service.
gcloud run services add-iam-policy-binding "$SERVICE" --region "$REGION" \
  --member "serviceAccount:${DEPLOY_SA}" --role roles/run.developer >/dev/null
# Deploying a revision that runs as chai-shop-run needs actAs on that one account.
gcloud iam service-accounts add-iam-policy-binding "$RUN_SA" \
  --member "serviceAccount:${DEPLOY_SA}" --role roles/iam.serviceAccountUser >/dev/null
# Push images to this one repository.
gcloud artifacts repositories add-iam-policy-binding "$AR_REPO" --location "$REGION" \
  --member "serviceAccount:${DEPLOY_SA}" --role roles/artifactregistry.writer >/dev/null
echo "granted (re-running is a no-op)"

say "6. Workload Identity Pool ${POOL} and provider ${PROVIDER}"
if ! gcloud iam workload-identity-pools describe "$POOL" --location global >/dev/null 2>&1; then
  gcloud iam workload-identity-pools create "$POOL" --location global --display-name "GitHub Actions"
else
  echo "pool exists"
fi
MAPPING="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.repository_owner_id=assertion.repository_owner_id,attribute.ref=assertion.ref,attribute.workflow_ref=assertion.workflow_ref,attribute.event_name=assertion.event_name"
# Only this repository (by name and by owner id), only main, only release.yml, only a manual dispatch.
# A workflow added on a branch (ci/preview-workflow) or a pull_request_target run can never get a token.
CONDITION="assertion.repository_owner_id == '${GITHUB_OWNER_ID}' && assertion.repository == '${GITHUB_REPO}' && assertion.ref == 'refs/heads/main' && assertion.workflow_ref == '${GITHUB_REPO}/.github/workflows/release.yml@refs/heads/main' && assertion.event_name == 'workflow_dispatch'"
if ! gcloud iam workload-identity-pools providers describe "$PROVIDER" --location global --workload-identity-pool "$POOL" >/dev/null 2>&1; then
  gcloud iam workload-identity-pools providers create-oidc "$PROVIDER" --location global \
    --workload-identity-pool "$POOL" --display-name "ak9381/chai-shop main" \
    --issuer-uri "https://token.actions.githubusercontent.com" \
    --attribute-mapping "$MAPPING" --attribute-condition "$CONDITION"
else
  gcloud iam workload-identity-pools providers update-oidc "$PROVIDER" --location global \
    --workload-identity-pool "$POOL" --attribute-mapping "$MAPPING" --attribute-condition "$CONDITION" >/dev/null
  echo "provider exists; mapping and condition re-applied"
fi

say "7. Only ${GITHUB_REPO} may act as the deploy account"
gcloud iam service-accounts add-iam-policy-binding "$DEPLOY_SA" --role roles/iam.workloadIdentityUser \
  --member "principalSet://iam.googleapis.com/projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/${POOL}/attribute.repository/${GITHUB_REPO}" >/dev/null
echo "bound"

PROVIDER_NAME="projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/${POOL}/providers/${PROVIDER}"
say "8. Set these as repository VARIABLES (Settings > Secrets and variables > Actions > Variables)"
echo "GCP_WIF_PROVIDER = ${PROVIDER_NAME}"
echo "GCP_DEPLOY_SA    = ${DEPLOY_SA}"
echo
echo "or with the GitHub CLI:"
echo "  gh variable set GCP_WIF_PROVIDER -R ${GITHUB_REPO} --body '${PROVIDER_NAME}'"
echo "  gh variable set GCP_DEPLOY_SA -R ${GITHUB_REPO} --body '${DEPLOY_SA}'"
echo
echo "The one SECRET release.yml needs is SHIPGATE_CI_HMAC_SECRET (the Ship Gate signing key)."
echo "Set it yourself in the repository settings; this script never reads or prints it."
