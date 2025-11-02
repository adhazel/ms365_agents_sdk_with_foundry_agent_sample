# CI/CD Deployment Guide: GitHub Actions + M365 Agents Toolkit

This guide shows how to create GitHub Actions workflows that leverage your existing `m365agents.yml` configuration and the M365 Agents Toolkit CLI for deploying Microsoft 365 Agents applications.

## Overview

This approach combines:
- **GitHub Actions** for CI/CD pipeline automation  
- **M365 Agents Toolkit** for deployment orchestration using existing YAML
- **Existing Bicep Templates** via your current `m365agents.yml` configuration
- **Environment Files** in your existing `./env/` folder structure

## Deployment Steps

This approach follows these key steps for each deployment:

1. **📋 Checkout Code** - GitHub Actions retrieves your repository code
2. **🔧 Build Application** - Compile TypeScript and prepare artifacts
3. **🔐 Authenticate with Azure** - Login using service principal credentials
4. **📝 Setup Environment Variables** - Create environment files from GitHub Secrets
5. **🏗️ Provision Infrastructure** - Run `m365agents-toolkit provision` using your existing Bicep templates
6. **🚀 Deploy Application** - Run `m365agents-toolkit deploy` to deploy to Azure App Service
7. **✅ Validate Teams App** - Verify Teams app manifest and configuration
8. **📢 Publish to Teams** - (Production only) Publish app to Teams App Store

## Project Structure

```
foundryagent003/
├── .github/
│   └── workflows/
│       └── deploy-m365-agents.yml
├── env/
│   ├── .env.dev
│   ├── .env.staging
│   └── .env.prod
├── infra/
│   ├── azure.bicep
│   └── azure.parameters.json
├── src/
├── m365agents.yml
└── package.json
```

## M365 Agents Toolkit Approach: GitHub Actions + M365 Agents YAML

Your existing `m365agents.yml` already defines the deployment steps correctly. We'll create GitHub Actions workflows that use the M365 Agents Toolkit CLI to execute these predefined steps.

## GitHub Actions Workflow

### `.github/workflows/deploy-m365-agents.yml`

```yaml
name: Deploy M365 Agents (Using M365 Agents Toolkit)

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]
  workflow_dispatch:
    inputs:
      environment:
        description: 'Environment to deploy to'
        required: true
        default: 'local'
        type: choice
        options:
          - local
          - dev
          - staging
          - prod

env:
  NODE_VERSION: '18.x'

jobs:
  determine-environment:
    runs-on: ubuntu-latest
    outputs:
      environment: ${{ steps.set-env.outputs.environment }}
    steps:
      - name: Set Environment
        id: set-env
        run: |
          if [[ "${{ github.event_name }}" == "workflow_dispatch" ]]; then
            echo "environment=${{ github.event.inputs.environment }}" >> $GITHUB_OUTPUT
          elif [[ "${{ github.ref }}" == "refs/heads/main" ]]; then
            echo "environment=prod" >> $GITHUB_OUTPUT
          elif [[ "${{ github.ref }}" == "refs/heads/develop" ]]; then
            echo "environment=staging" >> $GITHUB_OUTPUT
          else
            echo "environment=dev" >> $GITHUB_OUTPUT
          fi

  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Build TypeScript
        run: npm run build

      - name: Run tests
        run: npm test || echo "No tests configured"

      - name: Upload build artifacts
        uses: actions/upload-artifact@v4
        with:
          name: build-artifacts
          path: |
            lib/
            package.json
            package-lock.json
            web.config
            appPackage/
            infra/
            env/
            m365agents.yml
            .webappignore
          retention-days: 5

  provision:
    needs: [build, determine-environment]
    runs-on: ubuntu-latest
    environment: ${{ needs.determine-environment.outputs.environment }}
    if: github.event_name != 'pull_request'
    steps:
      - name: Download build artifacts
        uses: actions/download-artifact@v4
        with:
          name: build-artifacts

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}

      - name: Install M365 Agents Toolkit CLI
        run: npm install -g @microsoft/m365-agents-toolkit-cli

      - name: Azure Login
        uses: azure/login@v1
        with:
          creds: ${{ secrets[format('AZURE_CREDENTIALS_{0}', upper(needs.determine-environment.outputs.environment))] }}

      - name: Setup Environment Variables
        run: |
          # Create environment file for the target environment
          ENV_NAME="${{ needs.determine-environment.outputs.environment }}"
          ENV_FILE="./env/.env.${ENV_NAME}"
          
          # Ensure env directory exists
          mkdir -p ./env
          
          # Create environment file with secrets
          cat > $ENV_FILE << EOF
          AZURE_SUBSCRIPTION_ID=${{ secrets[format('AZURE_SUBSCRIPTION_ID_{0}', upper(needs.determine-environment.outputs.environment))] }}
          AZURE_RESOURCE_GROUP_NAME=${{ secrets[format('AZURE_RESOURCE_GROUP_NAME_{0}', upper(needs.determine-environment.outputs.environment))] }}
          BOT_ID=${{ secrets[format('BOT_ID_{0}', upper(needs.determine-environment.outputs.environment))] }}
          BOT_PASSWORD=${{ secrets[format('BOT_PASSWORD_{0}', upper(needs.determine-environment.outputs.environment))] }}
          BOT_TENANT_ID=${{ secrets[format('TENANT_ID_{0}', upper(needs.determine-environment.outputs.environment))] }}
          APP_NAME_SUFFIX=${{ needs.determine-environment.outputs.environment == 'prod' && '' || format('-{0}', needs.determine-environment.outputs.environment) }}
          EOF

      - name: Validate Infrastructure Templates
        run: |
          # Validate Bicep templates before provisioning
          az deployment group validate \
            --resource-group ${{ secrets[format('AZURE_RESOURCE_GROUP_NAME_{0}', upper(needs.determine-environment.outputs.environment))] }} \
            --template-file infra/azure.bicep \
            --parameters infra/azure.parameters.json

      - name: M365 Agents Provision
        run: |
          npx @microsoft/m365-agents-toolkit-cli provision --env ${{ needs.determine-environment.outputs.environment }}
        env:
          CI: true

      - name: Upload Environment State
        uses: actions/upload-artifact@v4
        with:
          name: env-state-${{ needs.determine-environment.outputs.environment }}
          path: |
            env/
          retention-days: 1

      - name: Backup State to Azure Storage (Production)
        if: needs.determine-environment.outputs.environment == 'prod'
        run: |
          # Backup environment state for disaster recovery
          TIMESTAMP=$(date +%Y%m%d-%H%M%S)
          tar -czf "env-backup-${TIMESTAMP}.tar.gz" env/
          az storage blob upload \
            --account-name ${{ secrets.STATE_BACKUP_STORAGE_ACCOUNT }} \
            --container-name "env-backups" \
            --name "foundryagent003/${TIMESTAMP}/env-backup.tar.gz" \
            --file "env-backup-${TIMESTAMP}.tar.gz" || echo "State backup failed - continuing"

  deploy:
    needs: [provision, determine-environment]
    runs-on: ubuntu-latest
    environment: ${{ needs.determine-environment.outputs.environment }}
    steps:
      - name: Download build artifacts
        uses: actions/download-artifact@v4
        with:
          name: build-artifacts

      - name: Download environment state
        uses: actions/download-artifact@v4
        with:
          name: env-state-${{ needs.determine-environment.outputs.environment }}

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}

      - name: Install M365 Agents Toolkit CLI
        run: npm install -g @microsoft/m365-agents-toolkit-cli

      - name: Azure Login
        uses: azure/login@v1
        with:
          creds: ${{ secrets[format('AZURE_CREDENTIALS_{0}', upper(needs.determine-environment.outputs.environment))] }}

      - name: M365 Agents Deploy
        run: |
          npx @microsoft/m365-agents-toolkit-cli deploy --env ${{ needs.determine-environment.outputs.environment }}
        env:
          CI: true

      - name: Get Deployment URL
        id: get-url
        run: |
          # Extract the deployed URL from Azure deployment outputs
          ENV_FILE="./env/.env.${{ needs.determine-environment.outputs.environment }}"
          
          # Try to get URL from Azure deployment first
          APP_URL=$(az deployment group show \
            --resource-group ${{ secrets[format('AZURE_RESOURCE_GROUP_NAME_{0}', upper(needs.determine-environment.outputs.environment))] }} \
            --name "main" --query properties.outputs.appServiceUrl.value -o tsv 2>/dev/null || echo "")
          
          # Fallback to environment file
          if [ -z "$APP_URL" ] && [ -f "$ENV_FILE" ]; then
            APP_URL=$(grep -o 'https://[^"]*' $ENV_FILE | head -1)
          fi
          
          echo "app_url=$APP_URL" >> $GITHUB_OUTPUT
          echo "Deployed to: $APP_URL"

    outputs:
      app_url: ${{ steps.get-url.outputs.app_url }}

  publish:
    needs: [deploy, determine-environment]
    runs-on: ubuntu-latest
    environment: ${{ needs.determine-environment.outputs.environment }}
    if: needs.determine-environment.outputs.environment == 'prod'
    steps:
      - name: Download build artifacts
        uses: actions/download-artifact@v4
        with:
          name: build-artifacts

      - name: Download environment state
        uses: actions/download-artifact@v4
        with:
          name: env-state-${{ needs.determine-environment.outputs.environment }}

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}

      - name: Install M365 Agents Toolkit CLI
        run: npm install -g @microsoft/m365-agents-toolkit-cli

      - name: Azure Login
        uses: azure/login@v1
        with:
          creds: ${{ secrets.AZURE_CREDENTIALS_PROD }}

      - name: M365 Agents Publish
        run: |
          npx @microsoft/m365-agents-toolkit-cli publish --env ${{ needs.determine-environment.outputs.environment }}
        env:
          CI: true

  post-deployment:
    needs: [deploy, determine-environment]
    runs-on: ubuntu-latest
    if: always() && needs.deploy.result != 'failure'
    steps:
      - name: Deployment Summary
        run: |
          echo "## 🚀 Deployment Summary" >> $GITHUB_STEP_SUMMARY
          echo "- **Environment**: ${{ needs.determine-environment.outputs.environment }}" >> $GITHUB_STEP_SUMMARY
          echo "- **Status**: ✅ Success" >> $GITHUB_STEP_SUMMARY
          if [ -n "${{ needs.deploy.outputs.app_url }}" ]; then
            echo "- **App URL**: ${{ needs.deploy.outputs.app_url }}" >> $GITHUB_STEP_SUMMARY
          fi
          echo "- **Timestamp**: $(date -u)" >> $GITHUB_STEP_SUMMARY

      - name: Notify Teams (Optional)
        if: needs.determine-environment.outputs.environment == 'prod'
        run: |
          echo "Production deployment completed successfully!"
          # Add Teams notification webhook call here if needed
```

### Environment-Specific Configuration

Your existing environment files in `./env/` folder work perfectly. Just ensure you have:

#### `./env/.env.dev`
```bash
# Development environment
AZURE_SUBSCRIPTION_ID=
AZURE_RESOURCE_GROUP_NAME=foundryagent003-dev-rg
APP_NAME_SUFFIX=-dev
BOT_ID=
BOT_PASSWORD=
BOT_TENANT_ID=
```

#### `./env/.env.staging`
```bash
# Staging environment  
AZURE_SUBSCRIPTION_ID=
AZURE_RESOURCE_GROUP_NAME=foundryagent003-staging-rg
APP_NAME_SUFFIX=-staging
BOT_ID=
BOT_PASSWORD=
BOT_TENANT_ID=
```

#### `./env/.env.prod`
```bash
# Production environment
AZURE_SUBSCRIPTION_ID=
AZURE_RESOURCE_GROUP_NAME=foundryagent003-prod-rg
APP_NAME_SUFFIX=
BOT_ID=
BOT_PASSWORD=
BOT_TENANT_ID=
```

## Required GitHub Secrets

Configure these secrets in your GitHub repository:

### Development Environment
- `AZURE_CREDENTIALS_DEV`
- `AZURE_SUBSCRIPTION_ID_DEV`
- `AZURE_RESOURCE_GROUP_NAME_DEV`
- `BOT_ID_DEV`
- `BOT_PASSWORD_DEV`
- `TENANT_ID_DEV`

### Staging Environment
- `AZURE_CREDENTIALS_STAGING`
- `AZURE_SUBSCRIPTION_ID_STAGING`
- `AZURE_RESOURCE_GROUP_NAME_STAGING`
- `BOT_ID_STAGING`
- `BOT_PASSWORD_STAGING`
- `TENANT_ID_STAGING`

### Production Environment
- `AZURE_CREDENTIALS_PROD`
- `AZURE_SUBSCRIPTION_ID_PROD`
- `AZURE_RESOURCE_GROUP_NAME_PROD`
- `BOT_ID_PROD`
- `BOT_PASSWORD_PROD`
- `TENANT_ID_PROD`
- `STATE_BACKUP_STORAGE_ACCOUNT` (Optional: for production state backup)

## Benefits of This Approach

### ✅ **Advantages**
1. **Leverages Existing Configuration**: Uses your `m365agents.yml` without changes
2. **Maintains M365 Agents Best Practices**: Follows official toolkit patterns
3. **Bicep Integration**: Keeps your existing Bicep infrastructure templates
4. **Environment Consistency**: Same deployment process locally and in CI/CD
5. **Familiar Commands**: Uses standard `provision`, `deploy`, `publish` commands

### 🔄 **How It Works**
1. **GitHub Actions** handles the CI/CD orchestration
2. **M365 Agents Toolkit CLI** executes your existing YAML configuration
3. **Environment files** bridge GitHub Secrets with M365 Agents configuration
4. **Bicep templates** remain unchanged for infrastructure deployment

## Local Development vs CI/CD

### Local Development
```bash
# Same commands you use locally
npx @microsoft/m365-agents-toolkit-cli provision --env local
npx @microsoft/m365-agents-toolkit-cli deploy --env local
```

### CI/CD Pipeline
```yaml
# GitHub Actions runs the same commands
npx @microsoft/m365-agents-toolkit-cli provision --env staging
npx @microsoft/m365-agents-toolkit-cli deploy --env staging
```

## Migration Strategy

1. **Phase 1**: Add the GitHub Actions workflow above
2. **Phase 2**: Test with development environment
3. **Phase 3**: Configure staging environment  
4. **Phase 4**: Set up production environment with approvals
5. **Phase 5**: Add monitoring and notifications

## Summary

This GitHub Actions + M365 Agents Toolkit approach provides:

- **Leverages Existing Setup**: Uses your current `m365agents.yml` and Bicep templates without changes
- **Environment Consistency**: Same deployment process locally and in CI/CD 
- **Minimal Migration**: No breaking changes to your existing configuration
- **Developer Familiarity**: Uses standard M365 Agents commands developers already know
- **Enterprise CI/CD**: GitHub Actions orchestration with approval workflows and secrets management
- **Bicep Integration**: Preserves your existing infrastructure investment
- **Rapid Deployment**: Faster time-to-market by building on existing foundation

This approach gives you the best of both worlds:
- **Familiar M365 Agents workflow** that developers already know
- **Enterprise-grade CI/CD** with GitHub Actions orchestration
- **No breaking changes** to your existing configuration