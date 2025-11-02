# CI/CD Deployment Guide: Terraform + GitHub Actions for Microsoft 365 Agents

This guide provides a complete Terraform-based GitHub Actions pipeline for deploying Microsoft 365 Agents applications to Test and Production environments using Infrastructure as Code (IaC) principles.

## Overview

This approach combines:
- **Terraform** for Azure infrastructure provisioning and management
- **GitHub Actions** for CI/CD pipeline automation
- **Microsoft 365 Agents Toolkit** for Teams app deployment
- **Terraform Cloud/State Management** for state storage and collaboration

## Deployment Steps

This approach follows these key steps for each deployment:

1. **📋 Checkout Code** - GitHub Actions retrieves your repository code  
2. **🔧 Build Application** - Compile TypeScript and prepare artifacts
3. **🔐 Authenticate with Azure** - Login using service principal credentials
4. **🗄️ Initialize Terraform State** - Configure remote state backend in Azure Storage
5. **✅ Terraform Validate** - Validate Terraform configuration syntax
6. **📋 Terraform Plan** - Generate and review infrastructure changes  
7. **🏗️ Terraform Apply** - Deploy Azure infrastructure (App Service, Bot Service, etc.)
8. **🚀 Deploy Application** - Deploy built application to Azure App Service
9. **📝 Update Teams App Manifest** - Configure manifest with deployed endpoints
10. **✅ Validate Teams App** - Verify Teams app configuration
11. **📢 Publish to Teams** - (Production only) Publish app to Teams App Store

## Project Structure

```
foundryagent003/
├── .github/
│   └── workflows/
│       ├── terraform-plan.yml
│       ├── terraform-apply.yml
│       └── deploy-app.yml
├── terraform/
│   ├── environments/
│   │   ├── test/
│   │   │   ├── main.tf
│   │   │   ├── variables.tf
│   │   │   └── terraform.tfvars
│   │   └── prod/
│   │       ├── main.tf
│   │       ├── variables.tf
│   │       └── terraform.tfvars
│   ├── modules/
│   │   ├── app-service/
│   │   ├── bot-service/
│   │   └── monitoring/
│   ├── main.tf
│   ├── variables.tf
│   ├── outputs.tf
│   └── providers.tf
├── src/
└── package.json
```

## Terraform Infrastructure

### 1. Root Module (`terraform/main.tf`)

```hcl
terraform {
  required_version = ">= 1.5"
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 3.80"
    }
    azuread = {
      source  = "hashicorp/azuread"
      version = "~> 2.45"
    }
  }
  
  backend "azurerm" {
    # Configuration will be provided via backend config files
  }
}

provider "azurerm" {
  features {
    resource_group {
      prevent_deletion_if_contains_resources = false
    }
  }
}

provider "azuread" {}

# Data sources
data "azurerm_client_config" "current" {}

# Resource Group
resource "azurerm_resource_group" "main" {
  name     = "${var.project_name}-${var.environment}-rg"
  location = var.location
  
  tags = local.common_tags
}

# Storage Account for Application
resource "azurerm_storage_account" "app" {
  name                     = "${replace(var.project_name, "-", "")}${var.environment}storage"
  resource_group_name      = azurerm_resource_group.main.name
  location                 = azurerm_resource_group.main.location
  account_tier             = "Standard"
  account_replication_type = "LRS"
  
  tags = local.common_tags
}

# App Service Plan (Flex Consumption)
resource "azurerm_service_plan" "main" {
  name                = "${var.project_name}-${var.environment}-asp"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  os_type             = "Linux"
  sku_name            = "FC1"  # Flex Consumption
  
  tags = local.common_tags
}

# Application Insights
resource "azurerm_application_insights" "main" {
  name                = "${var.project_name}-${var.environment}-ai"
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name
  application_type    = "Node.JS"
  
  tags = local.common_tags
}

# App Service
resource "azurerm_linux_web_app" "main" {
  name                = "${var.project_name}-${var.environment}-webapp"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_service_plan.main.location
  service_plan_id     = azurerm_service_plan.main.id
  
  site_config {
    always_on = false  # Not supported for Flex Consumption
    
    application_stack {
      node_version = "18-lts"
    }
    
    app_command_line = "npm start"
  }
  
  app_settings = {
    "WEBSITE_NODE_DEFAULT_VERSION"           = "~18"
    "SCM_DO_BUILD_DURING_DEPLOYMENT"        = "true"
    "WEBSITE_RUN_FROM_PACKAGE"              = "1"
    "APPINSIGHTS_INSTRUMENTATIONKEY"        = azurerm_application_insights.main.instrumentation_key
    "APPLICATIONINSIGHTS_CONNECTION_STRING" = azurerm_application_insights.main.connection_string
    
    # M365 Agents specific settings
    "BOT_ID"                    = var.bot_id
    "BOT_PASSWORD"              = var.bot_password
    "BOT_TENANT_ID"             = var.tenant_id
    "TEAMS_APP_ID"              = var.teams_app_id
    "MicrosoftAppType"          = "MultiTenant"
    "MicrosoftAppId"            = var.bot_id
    "MicrosoftAppPassword"      = var.bot_password
    "MicrosoftAppTenantId"      = var.tenant_id
  }
  
  tags = local.common_tags
}

# Azure Bot Service
resource "azurerm_bot_service_azure_bot" "main" {
  name                = "${var.project_name}-${var.environment}-bot"
  resource_group_name = azurerm_resource_group.main.name
  location            = "global"
  microsoft_app_id    = var.bot_id
  sku                 = var.bot_sku
  endpoint            = "https://${azurerm_linux_web_app.main.default_hostname}/api/messages"
  
  tags = local.common_tags
}

# Bot Channel - Microsoft Teams
resource "azurerm_bot_channel_ms_teams" "main" {
  bot_name            = azurerm_bot_service_azure_bot.main.name
  location            = azurerm_bot_service_azure_bot.main.location
  resource_group_name = azurerm_resource_group.main.name
}

locals {
  common_tags = {
    Environment = var.environment
    Project     = var.project_name
    ManagedBy   = "Terraform"
    Repository  = var.repository_name
  }
}
```

### 2. Variables (`terraform/variables.tf`)

```hcl
variable "project_name" {
  description = "Name of the project"
  type        = string
  default     = "foundryagent003"
}

variable "environment" {
  description = "Environment name (test, prod)"
  type        = string
  validation {
    condition     = contains(["test", "prod"], var.environment)
    error_message = "Environment must be either 'test' or 'prod'."
  }
}

variable "location" {
  description = "Azure region for resources"
  type        = string
  default     = "East US"
}

variable "bot_id" {
  description = "Microsoft App ID for the bot"
  type        = string
  sensitive   = true
}

variable "bot_password" {
  description = "Microsoft App Password for the bot"
  type        = string
  sensitive   = true
}

variable "tenant_id" {
  description = "Azure AD Tenant ID"
  type        = string
}

variable "teams_app_id" {
  description = "Teams Application ID"
  type        = string
  sensitive   = true
}

variable "bot_sku" {
  description = "SKU for the Azure Bot Service"
  type        = string
  default     = "F0"  # Free tier
}

variable "repository_name" {
  description = "GitHub repository name"
  type        = string
  default     = "foundryagent003"
}
```

### 3. Outputs (`terraform/outputs.tf`)

```hcl
output "resource_group_name" {
  description = "Name of the resource group"
  value       = azurerm_resource_group.main.name
}

output "app_service_name" {
  description = "Name of the App Service"
  value       = azurerm_linux_web_app.main.name
}

output "app_service_hostname" {
  description = "Hostname of the App Service"
  value       = azurerm_linux_web_app.main.default_hostname
}

output "bot_service_name" {
  description = "Name of the Bot Service"
  value       = azurerm_bot_service_azure_bot.main.name
}

output "application_insights_name" {
  description = "Name of Application Insights"
  value       = azurerm_application_insights.main.name
}

output "application_insights_instrumentation_key" {
  description = "Application Insights Instrumentation Key"
  value       = azurerm_application_insights.main.instrumentation_key
  sensitive   = true
}

output "storage_account_name" {
  description = "Name of the storage account"
  value       = azurerm_storage_account.app.name
}
```

### 4. Environment-Specific Configuration

#### Test Environment (`terraform/environments/test/terraform.tfvars`)

```hcl
environment = "test"
location    = "East US"
bot_sku     = "F0"
```

#### Production Environment (`terraform/environments/prod/terraform.tfvars`)

```hcl
environment = "prod"
location    = "East US"
bot_sku     = "S1"
```

## GitHub Actions Workflows

### 1. Terraform Plan Workflow (`.github/workflows/terraform-plan.yml`)

```yaml
name: Terraform Plan

on:
  pull_request:
    branches: [main, develop]
    paths:
      - 'terraform/**'
      - '.github/workflows/terraform-plan.yml'

env:
  TF_VERSION: '1.6.0'
  TF_LOG: INFO

jobs:
  terraform-plan:
    name: 'Terraform Plan'
    runs-on: ubuntu-latest
    strategy:
      matrix:
        environment: [test, prod]
    
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup Terraform
        uses: hashicorp/setup-terraform@v3
        with:
          terraform_version: ${{ env.TF_VERSION }}

      - name: Azure Login
        uses: azure/login@v1
        with:
          creds: ${{ matrix.environment == 'test' && secrets.AZURE_CREDENTIALS_TEST || secrets.AZURE_CREDENTIALS_PROD }}

      - name: Terraform Init
        id: init
        run: |
          cd terraform
          terraform init \
            -backend-config="resource_group_name=${{ secrets[format('TF_STATE_RG_{0}', upper(matrix.environment))] }}" \
            -backend-config="storage_account_name=${{ secrets[format('TF_STATE_SA_{0}', upper(matrix.environment))] }}" \
            -backend-config="container_name=terraform-state" \
            -backend-config="key=${{ matrix.environment }}/terraform.tfstate"

      - name: Terraform Validate
        id: validate
        run: |
          cd terraform
          terraform validate

      - name: Terraform Plan
        id: plan
        run: |
          cd terraform
          terraform plan \
            -var-file="environments/${{ matrix.environment }}/terraform.tfvars" \
            -var="bot_id=${{ secrets[format('BOT_ID_{0}', upper(matrix.environment))] }}" \
            -var="bot_password=${{ secrets[format('BOT_PASSWORD_{0}', upper(matrix.environment))] }}" \
            -var="tenant_id=${{ secrets[format('TENANT_ID_{0}', upper(matrix.environment))] }}" \
            -var="teams_app_id=${{ secrets[format('TEAMS_APP_ID_{0}', upper(matrix.environment))] }}" \
            -out=tfplan-${{ matrix.environment }}

      - name: Upload Plan Artifact
        uses: actions/upload-artifact@v4
        with:
          name: tfplan-${{ matrix.environment }}
          path: terraform/tfplan-${{ matrix.environment }}
          retention-days: 5

      - name: Comment PR
        if: github.event_name == 'pull_request'
        uses: actions/github-script@v7
        with:
          script: |
            const output = `#### Terraform Plan for ${{ matrix.environment }} 🪐
            
            **Terraform Initialization:** \`${{ steps.init.outcome }}\`
            **Terraform Validation:** \`${{ steps.validate.outcome }}\`
            **Terraform Plan:** \`${{ steps.plan.outcome }}\`
            
            <details><summary>Show Plan Output</summary>
            
            \`\`\`terraform
            ${{ steps.plan.outputs.stdout }}
            \`\`\`
            
            </details>`;
            
            github.rest.issues.createComment({
              issue_number: context.issue.number,
              owner: context.repo.owner,
              repo: context.repo.repo,
              body: output
            });
```

### 2. Terraform Apply Workflow (`.github/workflows/terraform-apply.yml`)

```yaml
name: Terraform Apply

on:
  push:
    branches: [main, develop]
    paths:
      - 'terraform/**'
      - '.github/workflows/terraform-apply.yml'

env:
  TF_VERSION: '1.6.0'
  TF_LOG: INFO

jobs:
  determine-environment:
    runs-on: ubuntu-latest
    outputs:
      environment: ${{ steps.set-env.outputs.environment }}
    steps:
      - name: Set Environment
        id: set-env
        run: |
          if [[ "${{ github.ref }}" == "refs/heads/main" ]]; then
            echo "environment=prod" >> $GITHUB_OUTPUT
          elif [[ "${{ github.ref }}" == "refs/heads/develop" ]]; then
            echo "environment=test" >> $GITHUB_OUTPUT
          else
            echo "Environment not determined"
            exit 1
          fi

  terraform-apply:
    name: 'Terraform Apply'
    runs-on: ubuntu-latest
    needs: determine-environment
    environment: ${{ needs.determine-environment.outputs.environment }}
    
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup Terraform
        uses: hashicorp/setup-terraform@v3
        with:
          terraform_version: ${{ env.TF_VERSION }}

      - name: Azure Login
        uses: azure/login@v1
        with:
          creds: ${{ needs.determine-environment.outputs.environment == 'test' && secrets.AZURE_CREDENTIALS_TEST || secrets.AZURE_CREDENTIALS_PROD }}

      - name: Terraform Init
        run: |
          cd terraform
          terraform init \
            -backend-config="resource_group_name=${{ secrets[format('TF_STATE_RG_{0}', upper(needs.determine-environment.outputs.environment))] }}" \
            -backend-config="storage_account_name=${{ secrets[format('TF_STATE_SA_{0}', upper(needs.determine-environment.outputs.environment))] }}" \
            -backend-config="container_name=terraform-state" \
            -backend-config="key=${{ needs.determine-environment.outputs.environment }}/terraform.tfstate"

      - name: Terraform Validate
        run: |
          cd terraform
          terraform validate

      - name: Terraform Plan
        run: |
          cd terraform
          terraform plan \
            -var-file="environments/${{ needs.determine-environment.outputs.environment }}/terraform.tfvars" \
            -var="bot_id=${{ secrets[format('BOT_ID_{0}', upper(needs.determine-environment.outputs.environment))] }}" \
            -var="bot_password=${{ secrets[format('BOT_PASSWORD_{0}', upper(needs.determine-environment.outputs.environment))] }}" \
            -var="tenant_id=${{ secrets[format('TENANT_ID_{0}', upper(needs.determine-environment.outputs.environment))] }}" \
            -var="teams_app_id=${{ secrets[format('TEAMS_APP_ID_{0}', upper(needs.determine-environment.outputs.environment))] }}" \
            -out=tfplan

      - name: Terraform Apply
        run: |
          cd terraform
          terraform apply -auto-approve tfplan

      - name: Get Terraform Outputs
        id: terraform-outputs
        run: |
          cd terraform
          echo "app_service_name=$(terraform output -raw app_service_name)" >> $GITHUB_OUTPUT
          echo "resource_group_name=$(terraform output -raw resource_group_name)" >> $GITHUB_OUTPUT
          echo "app_service_hostname=$(terraform output -raw app_service_hostname)" >> $GITHUB_OUTPUT

      - name: Set Output for Next Job
        id: infra-outputs
        run: |
          echo "app_service_name=${{ steps.terraform-outputs.outputs.app_service_name }}" >> $GITHUB_OUTPUT
          echo "resource_group_name=${{ steps.terraform-outputs.outputs.resource_group_name }}" >> $GITHUB_OUTPUT
          echo "environment=${{ needs.determine-environment.outputs.environment }}" >> $GITHUB_OUTPUT

    outputs:
      app_service_name: ${{ steps.infra-outputs.outputs.app_service_name }}
      resource_group_name: ${{ steps.infra-outputs.outputs.resource_group_name }}
      environment: ${{ steps.infra-outputs.outputs.environment }}

  deploy-application:
    name: 'Deploy Application'
    runs-on: ubuntu-latest
    needs: [terraform-apply, determine-environment]
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '18.x'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Build application
        run: npm run build

      - name: Create deployment package
        run: |
          zip -r deployment.zip . \
            -x "*.git*" "node_modules/*" "src/*" "terraform/*" ".github/*" \
            "*.md" "*.yml" "*.yaml"

      - name: Azure Login
        uses: azure/login@v1
        with:
          creds: ${{ needs.determine-environment.outputs.environment == 'test' && secrets.AZURE_CREDENTIALS_TEST || secrets.AZURE_CREDENTIALS_PROD }}

      - name: Deploy to Azure App Service
        uses: azure/webapps-deploy@v2
        with:
          app-name: ${{ needs.terraform-apply.outputs.app_service_name }}
          package: deployment.zip

      - name: Install M365 Agents Toolkit CLI
        run: npm install -g @microsoft/m365-agents-toolkit-cli

      - name: Setup M365 Environment
        run: |
          echo "TEAMS_APP_ID=${{ secrets[format('TEAMS_APP_ID_{0}', upper(needs.determine-environment.outputs.environment))] }}" >> .env.${{ needs.determine-environment.outputs.environment }}
          echo "BOT_ID=${{ secrets[format('BOT_ID_{0}', upper(needs.determine-environment.outputs.environment))] }}" >> .env.${{ needs.determine-environment.outputs.environment }}
          echo "BOT_PASSWORD=${{ secrets[format('BOT_PASSWORD_{0}', upper(needs.determine-environment.outputs.environment))] }}" >> .env.${{ needs.determine-environment.outputs.environment }}
          echo "BOT_ENDPOINT=https://${{ needs.terraform-apply.outputs.app_service_hostname }}" >> .env.${{ needs.determine-environment.outputs.environment }}

      - name: Validate Teams App Manifest
        run: |
          npx @microsoft/m365-agents-toolkit-cli validate --env ${{ needs.determine-environment.outputs.environment }}

      - name: Update Teams App Package
        run: |
          npx @microsoft/m365-agents-toolkit-cli package --env ${{ needs.determine-environment.outputs.environment }}

      - name: Publish to Teams App Store (Production Only)
        if: needs.determine-environment.outputs.environment == 'prod'
        run: |
          npx @microsoft/m365-agents-toolkit-cli publish --env ${{ needs.determine-environment.outputs.environment }}
```

## State Management Setup

### 1. Terraform Backend Storage

Create Azure Storage Account for Terraform state:

```bash
# For Test Environment
az group create --name "foundryagent003-terraform-test-rg" --location "East US"
az storage account create --name "foundryagent003tfstatetest" \
  --resource-group "foundryagent003-terraform-test-rg" \
  --location "East US" --sku "Standard_LRS"
az storage container create --name "terraform-state" \
  --account-name "foundryagent003tfstatetest"

# For Production Environment  
az group create --name "foundryagent003-terraform-prod-rg" --location "East US"
az storage account create --name "foundryagent003tfstateprod" \
  --resource-group "foundryagent003-terraform-prod-rg" \
  --location "East US" --sku "Standard_LRS"
az storage container create --name "terraform-state" \
  --account-name "foundryagent003tfstateprod"
```

### 2. Backend Configuration Files

#### Test Backend (`terraform/environments/test/backend.hcl`)

```hcl
resource_group_name  = "foundryagent003-terraform-test-rg"
storage_account_name = "foundryagent003tfstatetest"
container_name       = "terraform-state"
key                  = "test/terraform.tfstate"
```

#### Production Backend (`terraform/environments/prod/backend.hcl`)

```hcl
resource_group_name  = "foundryagent003-terraform-prod-rg"
storage_account_name = "foundryagent003tfstateprod"
container_name       = "terraform-state"
key                  = "prod/terraform.tfstate"
```

## GitHub Secrets Configuration

Set up the following secrets in your GitHub repository:

### Test Environment Secrets
- `AZURE_CREDENTIALS_TEST` - Service principal JSON for test
- `BOT_ID_TEST` - Bot application ID for test
- `BOT_PASSWORD_TEST` - Bot password for test
- `TENANT_ID_TEST` - Azure AD tenant ID for test
- `TEAMS_APP_ID_TEST` - Teams app ID for test
- `TF_STATE_RG_TEST` - Terraform state resource group name
- `TF_STATE_SA_TEST` - Terraform state storage account name

### Production Environment Secrets
- `AZURE_CREDENTIALS_PROD` - Service principal JSON for production
- `BOT_ID_PROD` - Bot application ID for production
- `BOT_PASSWORD_PROD` - Bot password for production
- `TENANT_ID_PROD` - Azure AD tenant ID for production
- `TEAMS_APP_ID_PROD` - Teams app ID for production
- `TF_STATE_RG_PROD` - Terraform state resource group name
- `TF_STATE_SA_PROD` - Terraform state storage account name

## Service Principal Setup

Create service principals with appropriate permissions:

```bash
# Test Environment Service Principal
az ad sp create-for-rbac --name "foundryagent003-terraform-test-sp" \
  --role "Contributor" \
  --scopes "/subscriptions/{subscription-id}" \
  --sdk-auth

# Production Environment Service Principal
az ad sp create-for-rbac --name "foundryagent003-terraform-prod-sp" \
  --role "Contributor" \
  --scopes "/subscriptions/{subscription-id}" \
  --sdk-auth
```

Add additional permissions for Bot Framework:

```bash
# Add Microsoft Graph permissions
az ad app permission add --id {service-principal-app-id} \
  --api 00000003-0000-0000-c000-000000000000 \
  --api-permissions e1fe6dd8-ba31-4d61-89e7-88639da4683d=Scope

# Grant admin consent
az ad app permission admin-consent --id {service-principal-app-id}
```

## Local Development

### 1. Install Prerequisites

```bash
# Install Terraform
winget install Hashicorp.Terraform

# Install Azure CLI
winget install Microsoft.AzureCLI

# Verify installations
terraform --version
az --version
```

### 2. Local Terraform Commands

```bash
# Navigate to terraform directory
cd terraform

# Initialize Terraform
terraform init -backend-config="environments/test/backend.hcl"

# Validate configuration
terraform validate

# Plan changes
terraform plan -var-file="environments/test/terraform.tfvars" \
  -var="bot_id=your-bot-id" \
  -var="bot_password=your-bot-password" \
  -var="tenant_id=your-tenant-id" \
  -var="teams_app_id=your-teams-app-id"

# Apply changes
terraform apply -auto-approve
```

## Terraform Modules (Optional)

### App Service Module (`terraform/modules/app-service/main.tf`)

```hcl
variable "name" {
  description = "Name of the App Service"
  type        = string
}

variable "resource_group_name" {
  description = "Resource group name"
  type        = string
}

variable "location" {
  description = "Azure region"
  type        = string
}

variable "service_plan_id" {
  description = "Service plan ID"
  type        = string
}

variable "app_settings" {
  description = "Application settings"
  type        = map(string)
  default     = {}
}

variable "tags" {
  description = "Resource tags"
  type        = map(string)
  default     = {}
}

resource "azurerm_linux_web_app" "main" {
  name                = var.name
  resource_group_name = var.resource_group_name
  location            = var.location
  service_plan_id     = var.service_plan_id

  site_config {
    always_on = false

    application_stack {
      node_version = "18-lts"
    }

    app_command_line = "npm start"
  }

  app_settings = var.app_settings
  tags         = var.tags
}

output "id" {
  description = "App Service ID"
  value       = azurerm_linux_web_app.main.id
}

output "name" {
  description = "App Service name"
  value       = azurerm_linux_web_app.main.name
}

output "hostname" {
  description = "App Service hostname"
  value       = azurerm_linux_web_app.main.default_hostname
}
```

## Best Practices

### 1. Terraform Best Practices
- Use semantic versioning for Terraform providers
- Implement proper state locking with Azure Storage
- Use data sources instead of hardcoded values
- Implement proper tagging strategy
- Use Terraform modules for reusable components
- Always run `terraform validate` before `terraform plan`
- Use `-auto-approve` only in CI/CD pipelines

### 2. Security Best Practices
- Store sensitive values in GitHub Secrets
- Use Azure Key Vault for application secrets
- Implement least privilege access for service principals
- Enable audit logging for Terraform state changes
- Use separate Azure subscriptions for test/prod

### 3. CI/CD Best Practices
- Implement proper branch protection rules
- Require PR reviews for infrastructure changes
- Use environment-specific approval gates
- Implement proper artifact management
- Add comprehensive logging and monitoring

## Monitoring and Observability

### 1. Terraform State Monitoring

```hcl
# Add to main.tf for state monitoring
resource "azurerm_monitor_action_group" "terraform" {
  name                = "${var.project_name}-${var.environment}-terraform-alerts"
  resource_group_name = azurerm_resource_group.main.name
  short_name          = "tf-alerts"

  email_receiver {
    name          = "terraform-admin"
    email_address = var.admin_email
  }
}

resource "azurerm_monitor_metric_alert" "state_access" {
  name                = "terraform-state-access"
  resource_group_name = azurerm_resource_group.main.name
  scopes              = [azurerm_storage_account.terraform_state.id]
  description         = "Alert when Terraform state is accessed"
  
  criteria {
    metric_namespace = "Microsoft.Storage/storageAccounts"
    metric_name      = "Transactions"
    aggregation      = "Total"
    operator         = "GreaterThan"
    threshold        = 0
  }
  
  action {
    action_group_id = azurerm_monitor_action_group.terraform.id
  }
}
```

### 2. Application Monitoring

```hcl
# Application performance monitoring
resource "azurerm_monitor_metric_alert" "app_availability" {
  name                = "${var.project_name}-${var.environment}-availability"
  resource_group_name = azurerm_resource_group.main.name
  scopes              = [azurerm_linux_web_app.main.id]
  description         = "Alert when app availability drops"
  
  criteria {
    metric_namespace = "Microsoft.Web/sites"
    metric_name      = "HealthCheckStatus"
    aggregation      = "Average"
    operator         = "LessThan"
    threshold        = 1
  }
  
  action {
    action_group_id = azurerm_monitor_action_group.terraform.id
  }
}
```

## Troubleshooting

### Common Terraform Issues

1. **State Lock Issues**
   ```bash
   # Force unlock if necessary (use with caution)
   terraform force-unlock <lock-id>
   ```

2. **Provider Version Conflicts**
   ```bash
   # Update provider versions
   terraform init -upgrade
   ```

3. **Resource Already Exists**
   ```bash
   # Import existing resource
   terraform import azurerm_resource_group.main /subscriptions/{sub-id}/resourceGroups/{rg-name}
   ```

### GitHub Actions Debugging

1. **Enable Debug Logging**
   ```yaml
   env:
     ACTIONS_STEP_DEBUG: true
     ACTIONS_RUNNER_DEBUG: true
     TF_LOG: DEBUG
   ```

2. **Terraform Debug Output**
   ```yaml
   - name: Terraform Debug
     run: |
       terraform show
       terraform state list
   ```

## Cost Optimization

### 1. Resource Tagging for Cost Management

```hcl
locals {
  cost_tags = {
    CostCenter    = var.cost_center
    Environment   = var.environment
    Project       = var.project_name
    Owner         = var.owner_email
    AutoShutdown  = var.environment == "test" ? "true" : "false"
  }
}
```

### 2. Environment-Specific Sizing

```hcl
variable "app_service_sku" {
  description = "App Service SKU"
  type        = map(string)
  default = {
    test = "FC1"  # Flex Consumption
    prod = "P1v3" # Premium v3
  }
}
```

## Advanced Features

### 1. Multi-Region Deployment

```hcl
variable "regions" {
  description = "List of Azure regions"
  type        = list(string)
  default     = ["East US", "West US 2"]
}

resource "azurerm_resource_group" "main" {
  for_each = toset(var.regions)
  name     = "${var.project_name}-${var.environment}-${replace(lower(each.value), " ", "")}-rg"
  location = each.value
  
  tags = local.common_tags
}
```

### 2. Blue-Green Deployment Support

```hcl
variable "deployment_slot" {
  description = "Deployment slot name"
  type        = string
  default     = "staging"
}

resource "azurerm_linux_web_app_slot" "staging" {
  name           = var.deployment_slot
  app_service_id = azurerm_linux_web_app.main.id
  
  site_config {
    always_on = false
    
    application_stack {
      node_version = "18-lts"
    }
  }
  
  app_settings = azurerm_linux_web_app.main.app_settings
  tags         = local.common_tags
}
```

## Migration from Azure CLI/Bicep

If you're migrating from Azure CLI or Bicep:

1. **Import Existing Resources**
   ```bash
   terraform import azurerm_resource_group.main /subscriptions/{sub-id}/resourceGroups/{rg-name}
   terraform import azurerm_linux_web_app.main /subscriptions/{sub-id}/resourceGroups/{rg-name}/providers/Microsoft.Web/sites/{app-name}
   ```

2. **Generate Terraform Configuration**
   ```bash
   # Use Azure Export or Terraformer
   az group export --name "your-resource-group" --include-comments --include-parameter-default-value
   ```

## Summary

This Terraform + GitHub Actions approach provides:

- **Infrastructure as Code**: All Azure resources defined in version-controlled Terraform
- **Environment Consistency**: Identical infrastructure across test and production
- **State Management**: Centralized state storage with locking
- **Security**: Service principal authentication and secret management
- **Automation**: Fully automated CI/CD pipeline
- **Monitoring**: Built-in observability and alerting
- **Scalability**: Easy to extend for multiple regions or environments

The pipeline follows Terraform best practices and integrates seamlessly with the Microsoft 365 Agents SDK for a complete DevOps solution.