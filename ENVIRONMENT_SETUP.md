# Environment Configuration Guide

This demo includes sample environment files to help you set up your own configuration without exposing sensitive information.

## Sample Files Included

### Environment Files (`.env` files)
- **`.env.local.sample`** → Copy to `.env.local` for local development
- **`.env.playground.sample`** → Copy to `.env.playground` for Microsoft 365 Agents Playground
- **`.env.dev.sample`** → Copy to `.env.dev` for Azure deployment

### User Environment Files (`.env.user` files)
- **`.env.local.user.sample`** → Copy to `.env.local.user` for local secrets
- **`.env.playground.user.sample`** → Copy to `.env.playground.user` for playground secrets
- **`.env.dev.user.sample`** → Copy to `.env.dev.user` for deployment secrets

### Local Configuration Files
- **`.localConfigs.playground.sample`** → Copy to `.localConfigs.playground` for playground configuration

## Setup Instructions

### 1. Copy Sample Files
Copy the sample files to create your actual configuration files:

```bash
# Copy environment files
copy env\.env.local.sample env\.env.local
copy env\.env.playground.sample env\.env.playground
copy env\.env.dev.sample env\.env.dev

# Copy user environment files (for secrets)
copy env\.env.local.user.sample env\.env.local.user
copy env\.env.playground.user.sample env\.env.playground.user
copy env\.env.dev.user.sample env\.env.dev.user

# Copy local configuration file
copy .localConfigs.playground.sample .localConfigs.playground
```

### 2. Update Configuration Values

#### Required: Azure AI Foundry Settings
Update these in your copied `.env` files:
- `AI_FOUNDRY_ENDPOINT`: Your Azure AI Foundry project endpoint
- `AI_FOUNDRY_AGENT_ID`: Your deployed agent ID

#### Required: Authentication Secrets
Update these in your copied `.env.user` files:
- `SECRET_BOT_PASSWORD`: Your bot registration client secret

#### For Azure Deployment: Resource Details
Update these in your copied `.env.dev` file:
- `AZURE_SUBSCRIPTION_ID`: Your Azure subscription ID
- `AZURE_RESOURCE_GROUP_NAME`: Your resource group name
- `BOT_ID`: Your bot registration ID
- `BOT_TENANT_ID`: Your tenant ID
- All other Azure resource references

## Security Notes

- ✅ **Sample files are safe to commit** - They contain only template placeholders
- ❌ **Never commit actual `.env` files** - They contain your real configuration and secrets
- ✅ **Use `.gitignore`** - Ensure actual `.env` files are ignored by git
- ✅ **Use environment variables** - For production deployments, use proper secret management

## File Structure

```
env/
├── .env.local.sample          # Template for local development
├── .env.local                 # Your local configuration (git-ignored)
├── .env.playground.sample     # Template for playground
├── .env.playground            # Your playground configuration (git-ignored)
├── .env.dev.sample           # Template for Azure deployment
├── .env.dev                  # Your deployment configuration (git-ignored)
├── .env.local.user.sample    # Template for local secrets
├── .env.local.user           # Your local secrets (git-ignored)
├── .env.playground.user.sample # Template for playground secrets
├── .env.playground.user      # Your playground secrets (git-ignored)
├── .env.dev.user.sample      # Template for deployment secrets
└── .env.dev.user             # Your deployment secrets (git-ignored)
```

This approach ensures that:
1. **Your working environment stays intact** - Original files are preserved
2. **Customers get clean templates** - Sample files show exactly what to configure
3. **Security is maintained** - No sensitive data in version control
4. **Setup is straightforward** - Clear instructions for configuration