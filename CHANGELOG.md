# Release notes

## 0.2.0 · Pilot candidate

- Added first-run onboarding, invitations, account recovery, MFA and server-side sessions.
- Added access, equipment and software templates with versioned policies, routing, clarification, fulfillment and requester confirmation.
- Added business-hour deadlines, inbox, email worker, private staff notes, image attachments and reporting.
- Added production Compose packaging, operator commands and browser testing.

### Upgrade considerations

Back up first. The migration adds tables, extends workflow enums and assigns unique request numbers. Existing sessions require sign-in again. Configure SETUP_TOKEN and run setup. Public registration is disabled by default. Managed submissions require a policy ID and structured answers. Managed changes require the current version. Older tickets retain their original workflow. Test integrations against a staging instance before upgrading.

This release has no published support SLA. Keep the exact release and a tested backup available for rollback.
