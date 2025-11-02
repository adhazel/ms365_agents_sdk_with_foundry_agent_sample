# Bot Registration Module

The `azurebot.bicep` module creates the Azure Bot service registration.

## Usage
This module is automatically used by the main `azure.bicep` template during deployment. You typically don't need to deploy this module separately.

## Purpose
- Creates the Azure Bot service resource
- Configures Teams app registration
- Sets up the necessary permissions for the bot