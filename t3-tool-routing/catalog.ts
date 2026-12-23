// Ninety-six tools from twelve services, many with similar names: every verb on every service.
export interface CatalogEntry {
  name: string
  description: string
}

const VERBS = [
  { verb: 'create', phrase: 'Create a new' },
  { verb: 'get', phrase: 'Read one' },
  { verb: 'list', phrase: 'List', plural: true },
  { verb: 'update', phrase: 'Change fields of a' },
  { verb: 'delete', phrase: 'Delete a' },
  { verb: 'search', phrase: 'Search', plural: true },
  { verb: 'export', phrase: 'Export', plural: true },
  { verb: 'archive', phrase: 'Archive a' },
]
const SERVICES = {
  crm_contact: 'CRM contact',
  crm_deal: 'CRM deal',
  invoice: 'invoice',
  invoice_reminder: 'invoice payment reminder',
  ticket: 'support ticket',
  ticket_comment: 'comment on a support ticket',
  calendar_event: 'calendar event',
  calendar_invite: 'calendar invitation',
  repo_issue: 'repository issue',
  repo_pull_request: 'repository pull request',
  file: 'shared drive file',
  file_permission: 'shared drive file permission',
}

export const CATALOG: readonly CatalogEntry[] = Object.entries(SERVICES).flatMap(
  ([service, label]) =>
    VERBS.map(({ verb, phrase, plural }) => ({
      name: `${service}_${verb}`,
      description: `${phrase} ${label}${plural ? 's' : ''}.`,
    })),
)
