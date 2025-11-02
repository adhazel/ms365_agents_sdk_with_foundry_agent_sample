# Using Existing App Service Configuration

## Summary of Changes

Your M365 Agents project is configured to use your existing App Service instead of creating new resources.

## Existing Resources Template

Update these values with your actual resource details:

- **Subscription**: `your-subscription-id-here`
- **Resource Group**: `your-resource-group-name`
- **App Service**: `your-app-service-name`
- **Location**: Your Azure region (e.g., East US 2)
- **Domain**: `your-app-service-name.azurewebsites.net`

## What Will Happen During Provision

### ✅ Resources That Will Be Created
1. **Managed Identity** (`your-app-service-identity`) - New identity for OBO flow
2. **Bot Service Registration** - Connects your app to Teams

### 🔄 Resources That Will Be Updated
1. **Existing App Service** (`your-app-service-name`) - Updated with:
   - Your bot authentication settings
   - Azure AI Foundry configuration
   - Managed identity assignment
   - Environment variables for your agent

### ❌ Resources That Will NOT Be Created
1. **App Service Plan** - Using existing one
2. **New Web App** - Using existing app service

## Benefits of This Approach

✅ **No Quota Issues** - Reusing existing infrastructure
✅ **Cost Efficient** - No additional App Service Plan charges
✅ **Faster Deployment** - Only updating configuration, not creating resources
✅ **Proven Infrastructure** - Your existing App Service is already working

## Next Steps

1. **Provision**: Run `atk provision --env dev`
   - This will create the managed identity
   - Update your existing App Service configuration
   - Register the bot service

2. **Deploy**: Run `atk deploy --env dev`
   - This will deploy your M365 Agents code to the existing App Service

3. **Test**: Your agent will be available at `https://your-app-service-name.azurewebsites.net`

## Rollback Plan

If you need to revert to separate infrastructure:
1. Change `AZURE_RESOURCE_GROUP_NAME` back to a new resource group name
2. Restore the original Bicep template that creates new resources
3. Run provision again

## Configuration Files To Update

When using existing infrastructure, you'll need to update:

- `env/.env.dev` - Update to point to your existing resource group and App Service
- `infra/azure.bicep` - Modify to reference your existing App Service instead of creating new
- `infra/azure.parameters.json` - Update display names and parameters

This configuration approach can help resolve quota issues while maintaining all the functionality of your Azure AI Foundry integration!