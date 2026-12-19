# Pilot handbook

## Employee walkthrough

Open Service catalog and select the appropriate form. For access include a system, permission and date. For equipment provide an item, quantity, destination and required date. For software enter the vendor, product, license count, cost and three-letter currency code. Explain why you need it and submit. Avoid sensitive credentials. Use the request number to find it again.

Add a screenshot or comment if needed. A request for changes pauses the review deadline. Edit the request and resubmit with the missing information. You can cancel before approval. After fulfillment, confirm delivery or explain what remains unresolved.

## IT team walkthrough

Use My approvals to review requests assigned to you. Approve, request clarification or reject with a reason. Administrators can reassign work with a note. The fulfillment owner performs the approved action in the external system, starts fulfillment and records completion. Staff can mention colleagues using @ followed by their work email. Private notes are hidden from the requester, including a requester who works in IT. Attachments and decision notes are visible to the requester.

Use Dashboard to compare review and delivery times. The upper summary covers all tickets. Delivery performance uses up to 10,000 matching requests with creation dates in UTC. Stage compliance is calculated from completed managed stages. Time-to-decision and fulfillment summaries use elapsed time. Queue links show all dates. Audit search covers the latest 500 events. For larger reviews, use the database backup and your organization's data handling process.

## Commercial validation

Use the MIT application for a customer-operated deployment. The product page in `website/` contains a resettable demonstration, an actual catalog capture and proposed pricing. Review the public name and domain before publishing. Public issues are unsuitable for customer data. Establish a private support address, response windows, data processing terms and an incident contact before accepting paid work.

Interview ten IT administrators from companies with 50–300 employees. Ask each to demonstrate a recent request, describe who approved it, explain what blocked delivery, and identify the evidence needed later. Ask who can operate Docker, how upgrades and backups are handled and which support package they would buy. Record voluntary feedback and avoid collecting request content.

Select three pilot organizations willing to test real workflows. Agree on one owner, operating responsibilities, backup schedule, evaluation period and support price in writing. Invoice manually. Use introductions and training to evaluate the onboarding process. Track the following separately for each installation.

| Measure | Target |
| --- | --- |
| Clean install including first administrator | Under 30 minutes |
| Typical employee submission | Under two minutes |
| Successful unaided usability tasks | At least 90% |
| Sustained use | Four weeks |
| Combined volume | At least 100 completed requests |
| Paying customers | At least two |
| Recovery evidence | Restore and upgrade rehearsal per installation |

Before general availability, verify production hardware performance, browser compatibility, keyboard access and contrast across the main journeys. Review dependency reports, complete a qualified security review, test SMTP and configured storage failure handling, verify audit retention and document recovery objectives. Block launch on any unresolved data loss, unauthorized access or incorrect approval outcome. No telemetry is required for customer feedback.
