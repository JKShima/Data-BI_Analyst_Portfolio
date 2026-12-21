# Data & BI Analyst Portfolio

**[View the portfolio site](https://jkshima.github.io/Data-BI_Analyst_Portfolio/)**

| Project | What it does | Built with | Links |
| --- | --- | --- | --- |
| Meta Ads and CRM report | Matches ad spend with CRM lead status, from first click to enrollment, for marketing and sales teams. Demo on Meta Ads; also built for Google, LinkedIn and TikTok Ads | Supermetrics, Dataslayer, n8n, JavaScript, Chart.js, Python | [Live demo](https://jkshima.github.io/Data-BI_Analyst_Portfolio/meta-ads-crm-report/) · [Code](meta-ads-crm-report/) |

## Reports without a public demo

- **Campaign to enrollment report:** a Power BI report that joins several sources in one semantic model, following the path from a marketing campaign to a lead, an application and an enrolled student. Sources include Salesforce, lead origin and UTM values, admissions and enrollment records, Google Analytics 4 and targets. It also covers Alumnos Libres: students who take individual courses from a master's program instead of the full degree.

## Reports that shaped decisions

| Report | Key finding | What changed |
| --- | --- | --- |
| Lead life cycle | 8 to 10 months average time to decide | Past leads became a priority alongside new ones, and so did better lead traceability and consistent UTMs. |
| Competition between programs | Shared audiences between similar programs | Programs found clearer ways to stand out. Marketing reused audiences across similar programs, and sales assigned the same team members to them. |
| Reasons for losing leads | Price main reason for losing leads | Each program could be promoted in a way that answered its own objections. To support the price, messages highlighted international professors, agreements with other countries and the university's prestige. |
| Lead response times | Under 3 hours response time of the best-quality leads | Gave the sales team a clear reference for organizing follow-up. |
| Webinars and events | Over 10% of event participants applied | Justified keeping the events and promoting them more on social media. |

## AI projects

- **[Program research and buyer personas](ai-program-plans/):** Business Intelligence, Marketing, Communications and Sales worked together on more than 80 university programs. Each has a NotebookLM notebook connected to its own Gemini Gem, producing specific buyer personas, audiences and strategies that the teams review and decide on.
- **AI chatbot for prospective students (in progress):** an n8n webhook receives each question and sends it by HTTP request to a LibreChat agent, which answers using a PostgreSQL database of program information. Chat history is saved in PostgreSQL with an ID. It is designed to create a CRM lead when someone is interested.

## Integrations and workflow automation

Every lead integration keeps the UTM parameters, so each lead can be traced back to the campaign that brought it in.

| Platform | Flows |
| --- | --- |
| Make | Zoom and social media leads into Salesforce; Google Forms responses to the CRM, email marketing, Zoom or events |
| n8n | Landing page and web forms to the CRM and Zoom; on-demand web report from Google Sheets |
| Kissflow | Event registration with QR check-in and CRM follow-up; request surveys with automatic approval |
| Zapier | Zoom and form leads into the CRM |

Quality and reliability:

- **Backup first:** every integration saves the lead to Google Sheets before sending it anywhere else, so no lead is lost if a later step fails.
- **Error handling:** every important step has an error handler that logs the lead's full information and the error message to a Google Sheet, to be fixed and completed later.
- **Testing:** every integration is tested with test leads, duplicate records and missing fields.

The Meta Ads and CRM report demo uses fictional data.
