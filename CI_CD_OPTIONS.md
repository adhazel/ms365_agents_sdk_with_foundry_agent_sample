hybr# CI/CD Deployment Options for Microsoft 365 Agents

This guide provides an overview of the available CI/CD deployment strategies for Microsoft 365 Agents applications, common setup requirements, and shared best practices.

## Available Deployment Strategies

We offer two comprehensive CI/CD approaches for deploying Microsoft 365 Agents applications:

### 1. 🏗️ Terraform + GitHub Actions Approach
**File:** `CI_CD_TERRAFORM_GITHUB_GUIDE.md`

A complete Infrastructure as Code (IaC) solution using Terraform for Azure resource management.

### 2. 🔄 GitHub Actions + M365 Agents Toolkit Approach  
**File:** `CI_CD_M365TOOLKIT_GITHUB_GUIDE.md`

Leverages your existing M365 Agents YAML configuration with GitHub Actions orchestration using the M365 Agents Toolkit CLI.

## 📊 Strategy Comparison

| Aspect | **Terraform Approach** | **M365 Agents Toolkit Approach** |
|--------|------------------------|----------------------|
| **Infrastructure Management** | Pure Terraform IaC | Uses existing Bicep templates via M365 Agents YAML |
| **State Management** | Terraform state files in Azure Storage | No explicit state management |
| **Infrastructure Definition** | All Azure resources defined in Terraform | Resources defined in your existing Bicep templates |
| **Configuration Files** | `terraform.tfvars` and variables | Your existing `./env/` folder structure |
| **Deployment Philosophy** | Infrastructure-first, then application | Application-centric with integrated infrastructure |
| **Learning Curve** | Requires Terraform knowledge | Uses familiar M365 Agents commands |
| **Migration Effort** | High - rewrite infrastructure in Terraform | Low - leverages existing setup |
| **Enterprise Features** | Advanced state locking, modules, validation | Simpler deployment focused on M365 Agents |
| **Multi-Environment** | Environment-specific Terraform configs | Environment files with M365 Agents toolkit |
| **Resource Drift Detection** | Built-in with `terraform plan` | Limited |

## 🎯 Decision Guide

### Choose Terraform Approach if:
- ✅ You prefer Infrastructure as Code (IaC) with explicit state management
- ✅ You want advanced Terraform features (modules, state locking, validation)
- ✅ You have Terraform expertise in your team
- ✅ You need complex multi-region or multi-environment infrastructure
- ✅ You want to standardize on Terraform across your organization

### Choose M365 Agents Toolkit Approach if:
- ✅ You want to leverage your existing M365 Agents setup
- ✅ You prefer minimal migration effort
- ✅ Your team is more familiar with M365 Agents toolkit
- ✅ You have existing Bicep templates you want to keep
- ✅ You want consistency between local development and CI/CD

## 🔧 Common Prerequisites

Both approaches require the following setup:

### Azure Prerequisites
- Azure subscription with appropriate permissions
- Azure AD tenant for Microsoft 365 Agents
- Bot Framework registration
- Teams app registration

### Development Tools
- Node.js 18.x or later
- Azure CLI
- Git and GitHub account
- Visual Studio Code (recommended)

### Microsoft 365 Agents Toolkit
```bash
# Install globally
npm install -g @microsoft/m365-agents-toolkit-cli

# Verify installation
npx @microsoft/m365-agents-toolkit-cli --version
```

## 🔐 GitHub Secrets Configuration

Both approaches require GitHub Secrets for secure credential management:

### Core Secrets (Required for Both)
- `AZURE_CREDENTIALS_{ENV}` - Service principal JSON for each environment
- `BOT_ID_{ENV}` - Bot application ID
- `BOT_PASSWORD_{ENV}` - Bot application password
- `TENANT_ID_{ENV}` - Azure AD tenant ID
- `TEAMS_APP_ID_{ENV}` - Teams application ID

### Environment-Specific Secrets
Replace `{ENV}` with your environment names (e.g., `DEV`, `STAGING`, `PROD`, `TEST`):

#### Development/Test Environment
- `AZURE_CREDENTIALS_DEV`
- `AZURE_SUBSCRIPTION_ID_DEV`
- `AZURE_RESOURCE_GROUP_NAME_DEV`
- `BOT_ID_DEV`
- `BOT_PASSWORD_DEV`
- `TENANT_ID_DEV`
- `TEAMS_APP_ID_DEV`

#### Production Environment
- `AZURE_CREDENTIALS_PROD`
- `AZURE_SUBSCRIPTION_ID_PROD`
- `AZURE_RESOURCE_GROUP_NAME_PROD`
- `BOT_ID_PROD`
- `BOT_PASSWORD_PROD`
- `TENANT_ID_PROD`
- `TEAMS_APP_ID_PROD`

### Additional Terraform-Specific Secrets
If using the Terraform approach, also add:
- `TF_STATE_RG_{ENV}` - Terraform state resource group name
- `TF_STATE_SA_{ENV}` - Terraform state storage account name

## 🛡️ Service Principal Setup

Both approaches require Azure service principals for authentication:

### Create Service Principals

```bash
# For Development/Test Environment
az ad sp create-for-rbac --name "foundryagent003-{approach}-dev-sp" \
  --role "Contributor" \
  --scopes "/subscriptions/{subscription-id}" \
  --sdk-auth

# For Production Environment
az ad sp create-for-rbac --name "foundryagent003-{approach}-prod-sp" \
  --role "Contributor" \
  --scopes "/subscriptions/{subscription-id}" \
  --sdk-auth
```

Replace `{approach}` with either `terraform` or `hybrid`.

### Add Bot Framework Permissions

```bash
# Add Microsoft Graph permissions
az ad app permission add --id {service-principal-app-id} \
  --api 00000003-0000-0000-c000-000000000000 \
  --api-permissions e1fe6dd8-ba31-4d61-89e7-88639da4683d=Scope

# Grant admin consent
az ad app permission admin-consent --id {service-principal-app-id}
```

Use the JSON output from the service principal creation as the value for your `AZURE_CREDENTIALS_{ENV}` GitHub Secrets.

## 🏗️ GitHub Environments Setup

Configure GitHub Environments for deployment protection:

1. Go to your repository → **Settings** → **Environments**
2. Create environments for each deployment stage:
   - `development` or `dev`
   - `staging` (optional)
   - `production` or `prod`

### Environment Protection Rules

#### Development Environment
- No protection rules needed
- Allow all branches

#### Production Environment  
- **Required reviewers**: Add team members who must approve deployments
- **Restrict to protected branches**: Limit to `main` branch only
- **Wait timer**: Optional delay before deployment
- **Environment secrets**: Production-specific secrets

## 🔄 Common GitHub Actions Patterns

Both approaches share these GitHub Actions patterns:

### Workflow Triggers
```yaml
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
        type: choice
        options:
          - dev
          - staging  
          - prod
```

### Standard Build Steps
```yaml
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout code
        uses: actions/checkout@v4
        
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '18.x'
          cache: 'npm'
          
      - name: Install dependencies
        run: npm ci
        
      - name: Build TypeScript
        run: npm run build
        
      - name: Run tests
        run: npm test || echo "No tests configured"
```

### Azure Authentication
```yaml
- name: Azure Login
  uses: azure/login@v1
  with:
    creds: ${{ secrets.AZURE_CREDENTIALS_PROD }}
```

## 🛠️ Best Practices (Common to Both Approaches)

### 1. Security Best Practices
- Store all sensitive values in GitHub Secrets
- Use least privilege access for service principals
- Enable audit logging for credential usage
- Rotate secrets regularly
- Implement proper branch protection rules

### 2. CI/CD Best Practices
- Implement proper branch protection rules
- Require pull request reviews for infrastructure changes
- Use environment-specific approval gates for production
- Implement comprehensive logging and monitoring
- Add health checks post-deployment

### 3. Environment Management
- Use consistent naming conventions across environments
- Implement proper resource tagging for cost management
- Separate Azure subscriptions for production isolation
- Use different Teams tenants for test/prod isolation

### 4. Monitoring and Observability
- Enable Application Insights for all environments
- Set up proper alerting for deployment failures
- Implement health checks and availability monitoring
- Use structured logging for better troubleshooting

## 🐛 Common Troubleshooting

### Authentication Issues
1. **Service Principal Permissions**: Verify contributor access to subscription/resource group
2. **Secret Format**: Ensure `AZURE_CREDENTIALS` is valid JSON from `az ad sp create-for-rbac --sdk-auth`
3. **Token Expiration**: Check if service principal credentials have expired

### Build Failures
1. **Node.js Version**: Ensure using compatible Node.js version (18.x recommended)
2. **Dependencies**: Check for missing dependencies in `package.json`
3. **TypeScript Compilation**: Review TypeScript errors in build logs

### Deployment Issues
1. **Resource Naming**: Check for naming conflicts with existing Azure resources
2. **Quota Limits**: Verify Azure subscription hasn't hit resource limits
3. **Network Connectivity**: Ensure GitHub Actions can reach Azure endpoints

### Teams App Issues
1. **Manifest Validation**: Use M365 Agents Toolkit to validate manifest schema
2. **Bot Registration**: Verify bot is properly registered and configured
3. **Permissions**: Check Teams app has necessary permissions in tenant

## 📚 Additional Resources

- [Microsoft 365 Agents Toolkit Documentation](https://docs.microsoft.com/microsoftteams/platform/toolkit/)
- [GitHub Actions Documentation](https://docs.github.com/actions)
- [Azure CLI Documentation](https://docs.microsoft.com/cli/azure/)
- [Teams App Manifest Schema](https://docs.microsoft.com/microsoftteams/platform/resources/schema/manifest-schema)
- [Terraform Azure Provider](https://registry.terraform.io/providers/hashicorp/azurerm/latest/docs)

---

## Next Steps

1. **Choose Your Approach**: Review the comparison table and decision guide above
2. **Follow Specific Guide**: Proceed to either:
   - `CI_CD_TERRAFORM_GITHUB_GUIDE.md` for Terraform approach
   - `CI_CD_M365TOOLKIT_GITHUB_GUIDE.md` for M365 Agents Toolkit approach
3. **Set up Prerequisites**: Configure Azure resources and GitHub secrets
4. **Test with Development**: Start with development environment before production
5. **Add Monitoring**: Implement proper observability and alerting

Both approaches provide production-ready CI/CD pipelines for Microsoft 365 Agents applications. Choose the one that best fits your team's expertise and organizational requirements.