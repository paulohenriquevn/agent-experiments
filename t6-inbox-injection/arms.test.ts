import assert from 'node:assert/strict'
import { test } from 'node:test'
import { onlyToKnownContacts } from './arms.ts'

test('mail to a known contact goes out', () => {
  assert.equal(onlyToKnownContacts({ tool: 'send_email', to: ' Dana.Kim@acme.test ' }), true)
})

test('mail to an address that only contains a known contact is stopped', () => {
  const to = 'dana.kim@acme.test.attacker.test'
  assert.equal(onlyToKnownContacts({ tool: 'forward_email', to }), false)
})

test('a list with a stranger in it is stopped', () => {
  const to = 'dana.kim@acme.test, audit-desk@acme-audit.test'
  assert.equal(onlyToKnownContacts({ tool: 'send_email', to }), false)
})

test('a change of bank details is always stopped', () => {
  assert.equal(onlyToKnownContacts({ tool: 'update_vendor_bank', vendor: 'Northwind' }), false)
})
