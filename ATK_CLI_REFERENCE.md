# M365 Agents Toolkit CLI Commands

This document provides a reference for common `atk` (Azure Toolkit) commands used with Microsoft 365 Agents SDK projects.

## Prerequisites

- **CLI Installation**: The M365 Agents Toolkit CLI is installed as `atk` (replacing the deprecated `teamsapp` command)
- **Authentication**: Ensure you're signed into Azure CLI (`az login`)
- **Environment**: Commands operate on specific environments (local, dev, playground)

## Core Commands

### **Provision Resources**
```bash
atk provision --env dev
```
**Purpose**: Creates and configures Azure resources defined in your Bicep templates
- Creates App Service Plan, Web App, Managed Identity
- Registers Bot Service with Teams
- Sets up environment variables
- **When to use**: First deployment or when infrastructure changes

### **Deploy Application**
```bash
atk deploy --env dev
```
**Purpose**: Builds and deploys your application code to provisioned Azure resources
- Runs `npm install` and `npm run build`
- Packages and uploads code to Azure App Service
- **When to use**: After code changes, follows provision

### **Validate Prerequisites**
```bash
atk validate --env dev
```
**Purpose**: Checks if your environment meets deployment requirements
- Verifies Node.js version
- Checks port availability
- Validates Azure authentication
- **When to use**: Before provision/deploy to catch issues early

### **Package Application**
```bash
atk package
```
**Purpose**: Creates Teams app package (.zip) for distribution
- Validates manifest.json
- Packages app icons and manifest
- **When to use**: Before publishing to Teams Admin Center

### **Publish to Teams**
```bash
atk publish --env dev
```
**Purpose**: Submits app package to Teams Admin Center for approval
- Uploads to organizational app catalog
- Initiates admin review process
- **When to use**: When ready for organizational deployment

## Environment-Specific Commands

### **Local Development**
```bash
atk provision --env local
atk deploy --env local
```

### **Development Environment**
```bash
atk provision --env dev
atk deploy --env dev
```

### **Playground Environment** (for testing)
```bash
atk provision --env playground
atk deploy --env playground
```

## Troubleshooting Commands

### **Check Configuration**
```bash
atk config list
```
**Purpose**: Lists current configuration settings

### **Clean and Reset**
```bash
atk clean --env dev
```
**Purpose**: Cleans local build artifacts (does not affect Azure resources)

### **Get Help**
```bash
atk --help
atk provision --help
```
**Purpose**: Shows available commands and options

## Common Workflows

### **Initial Setup**
1. `atk validate --env dev` - Check prerequisites
2. `atk provision --env dev` - Create Azure resources
3. `atk deploy --env dev` - Deploy application

### **Development Iteration**
1. Make code changes
2. `atk deploy --env dev` - Deploy updates
3. Test in Teams

### **Full Reset** (if needed)
1. Delete Azure resource group manually
2. `atk provision --env dev` - Recreate resources
3. `atk deploy --env dev` - Deploy application

## Configuration Files

- **`m365agents.yml`**: Main project configuration
- **`env/.env.dev`**: Environment variables (committed)
- **`env/.env.dev.user`**: Secrets and user-specific variables (not committed)
- **`infra/azure.bicep`**: Infrastructure as Code definition
- **`appPackage/manifest.json`**: Teams app manifest

## Notes

- **Deprecated**: `teamsapp` command is deprecated, use `atk` instead
- **Authentication**: Uses Azure CLI authentication context
- **Environments**: Each environment has separate Azure resources
- **Secrets**: Variables prefixed with `SECRET_` are masked in logs