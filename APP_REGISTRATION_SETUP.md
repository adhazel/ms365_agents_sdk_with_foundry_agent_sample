# App Registration Setup Guide

## Your Pre-configured App Registration Details
- **Application (client) ID**: `3448a0f6-fbc5-40c4-ae59-fdb9cb893935`
- **Directory (tenant) ID**: `16b3c013-d300-468d-ac64-7eda0820b6d3`
- **Display name**: `m365agentbotservice1`

## Required Setup Steps

### Step 1: Create a Client Secret
1. Go to [Azure Portal](https://portal.azure.com)
2. Navigate to **Azure Active Directory** > **App registrations**
3. Find and click on **m365agentbotservice1** (or use client ID: `3448a0f6-fbc5-40c4-ae59-fdb9cb893935`)
4. Go to **Certificates & secrets** in the left menu
5. Click **+ New client secret**
6. Add a description (e.g., "M365 Agent Bot Secret")
7. Set expiration (recommend 24 months)
8. Click **Add**
9. **IMPORTANT**: Copy the **Value** (not the Secret ID) immediately - you won't be able to see it again!

### Step 2: Update Environment File
1. Open `env/.env.local.user` in your project
2. Replace the empty `SECRET_BOT_PASSWORD=` with your client secret:
   ```
   SECRET_BOT_PASSWORD=your_client_secret_value_here
   ```

### Step 3: Configure App Registration Permissions
Your app registration needs these API permissions:
1. In the app registration, go to **API permissions**
2. Ensure you have these Microsoft Graph permissions:
   - `User.Read` (delegated) - Usually added by default
   
### Step 4: Configure Redirect URIs (if needed)
1. In the app registration, go to **Authentication**
2. If you plan to test locally, you might need to add redirect URIs for your bot endpoint

### Step 5: Verify Application ID URI (Already Configured)
Your app registration already has the correct Application ID URI configured:
- **Current URI**: `api://3448a0f6-fbc5-40c4-ae59-fdb9cb893935`

## What This Configuration Does

### Dual Authentication Architecture
This setup uses **two separate authentication mechanisms**:

#### 1. Bot Framework Authentication (Your Pre-configured App Registration)
- **Purpose**: Teams Bot Framework authentication
- **App Registration**: `m365agentbotservice1` (`3448a0f6-fbc5-40c4-ae59-fdb9cb893935`)
- **Authentication**: Client Secret (password-based)
- **Used for**: Bot registration, Teams integration, message handling

#### 2. Managed Identity Authentication (Created by Deployment)
- **Purpose**: Azure services authentication with OBO (On-Behalf-Of) flow
- **Identity**: User Assigned Managed Identity (created automatically)
- **Authentication**: Passwordless, Azure-managed
- **Used for**: Azure AI Foundry calls, preserving user context, SSO

### Authentication Flow
1. **User → Teams**: User authenticates to Teams
2. **Teams → Bot**: Teams calls your bot with user context
3. **Bot Framework**: Uses your app registration for bot authentication
4. **Bot → Azure AI Foundry**: Uses Managed Identity with OBO to preserve user context
5. **Azure AI Foundry**: Sees the request as coming from the original user (SSO preserved)

### Benefits of This Approach
✅ **SSO Preserved**: User context flows through to Azure AI Foundry
✅ **OBO Flow Enabled**: Managed Identity handles user token exchange
✅ **No App Registration Creation**: Uses your pre-configured app
✅ **Security**: Passwordless authentication for Azure services
✅ **Best Practice**: Separates bot identity from service authentication

## Benefits
✅ No `aadApp/create` action needed during deployment
✅ Pre-configured permissions and settings
✅ Better for production environments
✅ Consistent app registration across environments
